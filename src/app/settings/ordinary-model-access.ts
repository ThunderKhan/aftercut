"use client";

import { useEffect, useRef, useState } from "react";
import { z } from "zod";

import type { ProviderPickerGroup } from "@/components/inference-identity/ProviderModelPicker";
import { credentialAccountStamp, credentialExpectedVersion } from "@/services/credentials/contract";
import { ordinaryReadinessReason, type OrdinaryReadinessIssue } from "@/services/credentials/ordinary-readiness";
import { namedModels, providerCatalog, providerSelection, type NamedProviderSelection } from "@/services/generation/provider-catalog";

const provider = z.enum(["google", "groq", "openrouter"]);
type Provider = z.infer<typeof provider>;
const credential = z.strictObject({
  provider, status: z.enum(["stored-not-verified", "not-stored"]), version: credentialExpectedVersion,
});
const metadata = z.strictObject({
  schemaVersion: z.literal(1), ok: z.literal(true), accountStamp: credentialAccountStamp,
  availableProviders: z.array(provider).max(3), credentials: z.array(credential).max(3),
}).refine(({ availableProviders, credentials }) => new Set(availableProviders).size === availableProviders.length &&
  new Set(credentials.map(row => row.provider)).size === credentials.length);
const readiness = z.strictObject({
  schemaVersion: z.literal(1), ok: z.literal(true), revision: z.string().regex(/^[a-f0-9]{64}$/u),
  version: credentialExpectedVersion, selection: providerSelection.refine(pair => pair.provider !== "xai"),
});
const readinessFailure = z.object({
  schemaVersion: z.literal(1), ok: z.literal(false), code: z.enum(["NOT_READY", "STALE_VERSION"]),
  reason: ordinaryReadinessReason.optional(),
});
const exactPairs = {
  google: { provider: "google", model: namedModels.google.id },
  groq: { provider: "groq", model: namedModels.groq.id },
  openrouter: { provider: "openrouter", model: namedModels.openrouter.id },
} as const satisfies Record<Provider, NamedProviderSelection>;

export type OrdinaryModelGrant = Readonly<{
  selection: Exclude<NamedProviderSelection, { provider: "xai" }>;
  revision: string;
  version: number;
  accountStamp: string;
  freshUntil: number;
  used?: true;
}>;
type Grants = Partial<Record<Provider, OrdinaryModelGrant>>;
export type ReadinessIssues = Partial<Record<Provider, OrdinaryReadinessIssue>>;
type Access = { state: "closed" | "unchecked" | "checking" | "sign-in" } |
  { state: "ready"; selections: NamedProviderSelection[] };
type Snapshot = { access: Access; stored: readonly Provider[]; grants: Grants; issues: ReadinessIssues; message: string; reuseUntil: number; retry?: true; pickerRefreshRequired?: true };
export type OrdinaryModelCheckStatus =
  | "idle" | "checking" | "verified" | "no-key" | "unverified" | "unavailable" | "sign-in" | "expired";

const checkCooldownMs = 12_000;
// Server grants last 60 seconds. Start the shorter window before the
// network request so latency can never extend the client-side window.
const grantFreshMs = 45_000;
const checkTimeoutMs = 18_000;

const copy = {
  closed: "Provider access isn’t available here.",
  unchecked: "Check model access for your saved keys.",
  checking: "Checking model access…",
  "sign-in": "Sign in to Studio again before checking model access.",
};

function beforeCheck(state: keyof typeof copy, message = copy[state]): Snapshot {
  return { access: { state }, stored: [], grants: {}, issues: {}, message, reuseUntil: 0 };
}

function checkStatusOf(snapshot: Snapshot, expired: boolean): OrdinaryModelCheckStatus {
  switch (snapshot.access.state) {
    case "closed": return "unavailable";
    case "unchecked": return "idle";
    case "ready":
      if (expired) return "expired";
      if (snapshot.access.selections.length > 0) return "verified";
      return snapshot.stored.length > 0 ? "unverified" : "no-key";
    default: return snapshot.access.state;
  }
}

function pickerGroups(snapshot: Snapshot): ProviderPickerGroup[] {
  return providerCatalog.flatMap(entry => {
    const id = provider.safeParse(entry.id);
    if (!id.success) return [];
    const grant = snapshot.grants[id.data];
    return [{ id: id.data, label: entry.displayName,
      models: grant ? [{ id: grant.selection.model, label: namedModels[id.data].displayName,
        availability: "selectable" as const }] : [],
      ...(!grant ? { note: snapshot.stored.includes(id.data) ? "Key saved · No verified route" : "Not connected" } : {}),
    }];
  });
}

const network = {
  mode: "same-origin", credentials: "same-origin", cache: "no-store", redirect: "error", referrerPolicy: "no-referrer",
} as const;
const authExpired = (status: number) => status === 401 || status === 403;

type CheckedRoute = { kind: "verified"; grant: OrdinaryModelGrant } | { kind: "sign-in" } |
  { kind: "unverified"; issue: OrdinaryReadinessIssue };

async function verifyExactRoute(
  selection: OrdinaryModelGrant["selection"], accountStamp: string, version: number, started: number, signal: AbortSignal,
): Promise<CheckedRoute> {
  const response = await fetch("/api/studio/provider-ready", {
    ...network, signal, method: "POST", headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ schemaVersion: 1, accountStamp, version, selection }),
  });
  if (authExpired(response.status)) return { kind: "sign-in" };
  if (!response.ok) {
    const failed = readinessFailure.safeParse(await response.json());
    return { kind: "unverified", issue: failed.success && failed.data.code === "STALE_VERSION" ? "stale" :
      failed.success && failed.data.reason ? failed.data.reason : "check-unavailable" };
  }
  const checked = readiness.safeParse(await response.json());
  if (!checked.success || checked.data.version !== version || checked.data.selection.provider !== selection.provider ||
      checked.data.selection.model !== selection.model) return { kind: "unverified", issue: "check-unavailable" };
  return { kind: "verified", grant: { selection, revision: checked.data.revision, version, accountStamp,
    freshUntil: started + grantFreshMs } };
}

// Only deliberate checks contact ordinary Studio endpoints; key material and
// the private brief never enter this hook. Save status alone never grants access.
export function useOrdinaryModelAccess(enabled: boolean, inventory?: z.infer<typeof metadata>) {
  const [previousEnabled, setPreviousEnabled] = useState(enabled);
  const [snapshot, setSnapshot] = useState(() => beforeCheck(enabled ? "unchecked" : "closed"));
  const [expiredAt, setExpiredAt] = useState(0);
  const [cooldownUntil, setCooldownUntil] = useState(0);
  const operation = useRef<AbortController | null>(null);
  const lastCheckStarted = useRef(-Infinity);
  if (previousEnabled !== enabled) {
    setPreviousEnabled(enabled);
    setSnapshot(beforeCheck(enabled ? "unchecked" : "closed"));
  }
  useEffect(() => {
    function abort() {
      operation.current?.abort();
      operation.current = null;
    }
    function leave() {
      abort();
      setSnapshot(beforeCheck(enabled ? "unchecked" : "closed"));
    }
    function restore(event: PageTransitionEvent) {
      if (event.persisted) leave();
    }
    window.addEventListener("pagehide", leave);
    window.addEventListener("pageshow", restore);
    return () => {
      window.removeEventListener("pagehide", leave);
      window.removeEventListener("pageshow", restore);
      abort();
    };
  }, [enabled]);

  function reset() {
    operation.current?.abort();
    operation.current = null;
    setSnapshot(beforeCheck(enabled ? "unchecked" : "closed"));
  }

  function markGrantUsed(original: OrdinaryModelGrant, attempt: OrdinaryModelGrant) {
    const host = original.selection.provider;
    setSnapshot(current => current.grants[host] === original
      ? { ...current, grants: { ...current.grants, [host]: { ...attempt, used: true } } }
      : current);
  }

  function requirePickerRefresh(original: OrdinaryModelGrant) {
    const now = Date.now();
    setSnapshot(current => {
      const latest = current.grants[original.selection.provider];
      if (latest?.accountStamp !== original.accountStamp || latest.version !== original.version ||
          latest.selection.model !== original.selection.model) return current;
      return { ...current, reuseUntil: Math.min(current.reuseUntil, now), pickerRefreshRequired: true };
    });
  }

  async function checkAccess(trigger: "open" | "retry", onStarted?: () => void, saved?: z.infer<typeof metadata>) {
    if (!enabled || operation.current || snapshot.access.state === "sign-in") return;
    const started = Date.now();
    // Opening is for the initial discovery only. Expiry or failure does not
    // make ordinary browsing start a new inventory-wide provider check.
    if (trigger === "open" && snapshot.access.state !== "unchecked") return;
    if (!saved && started - lastCheckStarted.current < checkCooldownMs) {
      setSnapshot(previous => ({ ...previous, retry: true }));
      return;
    }
    lastCheckStarted.current = started;
    setCooldownUntil(started + checkCooldownMs);
    const controller = new AbortController();
    const { signal } = controller;
    operation.current = controller;
    const current = () => !signal.aborted && operation.current === controller;
    const failed = () => beforeCheck("closed", "Couldn’t check model access. No release content was sent.");
    const grants: Grants = {};
    const issues: ReadinessIssues = {};
    const selections: NamedProviderSelection[] = [];
    let stored: Provider[] = [];
    function settle() {
      setSnapshot({ access: { state: "ready", selections }, grants, issues, stored,
        reuseUntil: selections.length ? started + grantFreshMs : 0,
        message: selections.length ? "Choose a verified model. Send shares only what you review." : stored.length ?
          "No saved key could be verified for these models." : "Add a provider key in Settings, then check model access." });
    }
    const timer = window.setTimeout(() => {
      if (!current()) return;
      operation.current = null;
      controller.abort();
      if (!selections.length) {
        setSnapshot(failed());
        return;
      }
      // A different saved provider timing out must not erase an exact grant
      // already issued for this session. No row unlocks until checking stops.
      for (const host of stored) if (!grants[host] && !issues[host]) issues[host] = "check-timeout";
      settle();
    }, checkTimeoutMs);
    setSnapshot(beforeCheck("checking"));
    try {
      onStarted?.();
      // Settings already holds a form stamp. Another inventory GET would invalidate it.
      let source: unknown = saved ?? inventory;
      if (!source) {
        const response = await fetch("/api/studio/provider-keys", { ...network, signal });
        if (!current()) return;
        if (!response.ok) {
          setSnapshot(beforeCheck(authExpired(response.status) ? "sign-in" : "closed"));
          return;
        }
        source = await response.json();
      }
      const parsed = metadata.safeParse(source);
      if (!current()) return;
      if (!parsed.success) {
        setSnapshot(beforeCheck("closed"));
        return;
      }
      const { accountStamp, availableProviders, credentials } = parsed.data;
      const checkable = credentials.filter(item => item.status === "stored-not-verified" &&
        availableProviders.includes(item.provider));
      stored = checkable.map(item => item.provider);
      // At most three named pairs. Serialize to avoid overlapping the server's
      // account-wide readiness/write lock.
      for (const { provider: host, version } of checkable) {
        const selection = exactPairs[host];
        try {
          const checked = await verifyExactRoute(selection, accountStamp, version, started, signal);
          if (!current()) return;
          if (checked.kind === "sign-in") {
            setSnapshot(beforeCheck("sign-in"));
            return;
          }
          if (checked.kind === "unverified") {
            issues[host] = checked.issue;
            continue;
          }
          grants[host] = checked.grant;
          selections.push(selection);
        } catch {
          if (!current()) return;
          issues[host] = "check-unavailable";
          // An unavailable provider does not authorize another route or start a send.
        }
      }
      if (!current()) return;
      settle();
    } catch {
      if (current()) setSnapshot(failed());
    } finally {
      window.clearTimeout(timer);
      if (operation.current === controller) operation.current = null;
    }
  }

  useEffect(() => {
    if (!cooldownUntil) return;
    // This clock only updates the card. Reaching the deadline never requests
    // access; the next retry requires another deliberate user action.
    const timer = window.setTimeout(() => setCooldownUntil(current => current === cooldownUntil ? 0 : current),
      Math.max(0, cooldownUntil - Date.now()));
    return () => window.clearTimeout(timer);
  }, [cooldownUntil]);

  const visible = enabled ? snapshot : beforeCheck("closed");
  const readyDeadline = visible.access.state === "ready" && visible.access.selections.length > 0 ? visible.reuseUntil : 0;
  useEffect(() => {
    if (!readyDeadline) return;
    // Updating the picker’s status is local only. It does not clear the
    // active public editor or implicitly refresh the expired access check.
    const timer = window.setTimeout(() => setExpiredAt(readyDeadline), Math.max(0, readyDeadline - Date.now()));
    return () => window.clearTimeout(timer);
  }, [readyDeadline]);
  const accessExpired = readyDeadline !== 0 && expiredAt === readyDeadline;
  const canRetry = enabled && (accessExpired || visible.retry || visible.access.state === "closed" ||
    (visible.access.state === "ready" && visible.access.selections.length === 0 && visible.stored.length > 0));
  function refreshSelectedAccess(original: OrdinaryModelGrant, signal: AbortSignal): Promise<CheckedRoute> {
    if (!enabled || operation.current || signal.aborted || visible.grants[original.selection.provider] !== original) {
      return Promise.resolve({ kind: "unverified", issue: "stale" });
    }
    // Keep the original session-bound form and key version: a new metadata GET
    // would rotate the stamp, which must not bind this click to a different actor.
    return verifyExactRoute(original.selection, original.accountStamp, original.version, Date.now(),
      AbortSignal.any([signal, AbortSignal.timeout(8_000)]));
  }

  return { access: visible.access, groups: visible.access.state === "ready" ? pickerGroups(visible) : [],
    message: visible.message, grants: visible.grants, checkAccess, refreshSelectedAccess, markGrantUsed, requirePickerRefresh,
    canRetry, accessExpired, pickerRefreshRequired: Boolean(visible.pickerRefreshRequired),
    checkStatus: checkStatusOf(visible, accessExpired), readinessIssues: visible.issues, coolingDown: enabled && cooldownUntil !== 0, reset };
}
