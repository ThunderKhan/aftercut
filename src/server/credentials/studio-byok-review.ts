import "server-only";

import { randomBytes, randomUUID, type KeyObject } from "node:crypto";
import { type NextRequest, NextResponse } from "next/server";
import { z } from "zod";

import { readBoundedJson } from "@/server/byok/json-body";
import { ordinaryProvider, ordinarySelection, type OrdinaryProvider, type OrdinarySelection } from "@/services/credentials/ordinary-provider";
import type { OrdinaryReadinessReason } from "@/services/credentials/ordinary-readiness";
import { credentialAccountStamp, credentialExpectedVersion, credentialKey, credentialRemoveRequest, credentialSaveRequest } from "@/services/credentials/contract";
import { byokPublicInput, type ByokPublicInput } from "@/services/generation/byok-quick";
import { releaseResult } from "@/services/release-contract";

import { isCurrentStudioVaultActor, sealStudioVaultCredential, studioVaultReadiness, verifyStudioVaultActor } from "./studio-vault-review";

// These handlers require separately configured ordinary-only ports. Never
// substitute owner credentials, authorization, or a sample result.
export const ordinaryByokReviewPath = {
  credentials: "/api/studio/provider-keys",
  readiness: "/api/studio/provider-ready",
  generation: "/api/studio/provider-generate",
} as const;
const selection = ordinarySelection;
const stampShape = { schemaVersion: z.literal(1), accountStamp: credentialAccountStamp };
const saveRequest = credentialSaveRequest.extend({ provider: ordinaryProvider, key: credentialKey.max(256) });
const removeRequest = credentialRemoveRequest.extend({ provider: ordinaryProvider });
const checkRequest = z.strictObject({ ...stampShape, version: credentialExpectedVersion, selection });
const sendRequest = z.strictObject({
  ...stampShape, revision: z.string().regex(/^[a-f0-9]{64}$/u), version: credentialExpectedVersion,
  consent: z.literal(true), selection, input: byokPublicInput,
});

export type OrdinaryVaultActor = NonNullable<Awaited<ReturnType<typeof verifyStudioVaultActor>>>;
type Envelope = NonNullable<ReturnType<typeof sealStudioVaultCredential>>;
type ScopedKey = { actor: OrdinaryVaultActor; selection: OrdinarySelection; version: number };
type Write = { actor: OrdinaryVaultActor; provider: OrdinaryProvider; expectedVersion: number | null; nextVersion: number; envelope: Envelope | null };

export interface OrdinaryByokReviewPorts {
  hosted?: {
    bind(actor: OrdinaryVaultActor, stamp: string, start: boolean): Promise<boolean>;
    issue(key: ScopedKey, revision: string): Promise<boolean>;
    consume(key: ScopedKey, revision: string): Promise<boolean>;
  };
  availableProviders?: readonly OrdinaryProvider[];
  // Only redacted, exact owned metadata may leave this writer port.
  readMetadata(actor: OrdinaryVaultActor): Promise<unknown>;
  compareAndWrite(operation: Write): Promise<{ status: "stale" } | { status: "stored"; row: unknown }>;
  keyring: { version: string; material: KeyObject };
  // The separate execution port owns reader/eligibility/reservation checks,
  // checks the exact account+credential revision, and never exposes a key.
  checkExactRoute(key: ScopedKey & { stillBound(): boolean }, signal: AbortSignal): Promise<true | OrdinaryReadinessReason>;
  dispatchOnce(attempt: ScopedKey & {
    requestId: string; grantId: string; input: ByokPublicInput; signal: AbortSignal;
  }): Promise<unknown>;
}

const headers = {
  "Cache-Control": "private, no-store, max-age=0",
  "Referrer-Policy": "no-referrer",
  "X-Content-Type-Options": "nosniff",
  Vary: "Cookie",
};
type Failure = "UNAVAILABLE" | "UNAUTHENTICATED" | "INVALID_REQUEST" | "STALE_VERSION" | "NOT_READY" | "INVALID_RESPONSE";
const messages: Record<Failure, [number, string]> = {
  UNAVAILABLE: [503, "Ordinary Studio provider access is not enabled."],
  UNAUTHENTICATED: [403, "Refresh your Studio sign-in before using provider access."],
  INVALID_REQUEST: [400, "Check the provider form and public input."],
  STALE_VERSION: [409, "This key or access check changed. Refresh and check the exact model again."],
  NOT_READY: [409, "This exact model is not ready for the saved key."],
  INVALID_RESPONSE: [502, "The selected model did not return a valid release. No retry was made."],
};
const json = (value: unknown, status = 200) => NextResponse.json(value, { status, headers });
const reject = (code: Failure) => json({ schemaVersion: 1, ok: false, code, message: messages[code][1] }, messages[code][0]);
const accountScope = (actor: OrdinaryVaultActor) => JSON.stringify([actor.projectUrl, actor.accountId]);
const sessionScope = (actor: OrdinaryVaultActor) => JSON.stringify([actor.projectUrl, actor.accountId, actor.sessionId]);
const loopback = (request: NextRequest) =>
  request.nextUrl.protocol === "http:" && ["localhost", "127.0.0.1"].includes(request.nextUrl.hostname);
const FORM_MS = 300_000;
const GRANT_MS = 60_000;
const MAX_ENTRIES = 128;

interface Form { stamp: string; expiresAt: number }
interface Grant { revision: string; stamp: string; version: number; selection: OrdinarySelection; expiresAt: number }

/** Hosted ports are created per request and persist grants in Postgres. */
export function createOrdinaryByokReview(ports?: OrdinaryByokReviewPorts) {
  const forms = new Map<string, Form>();
  const grants = new Map<string, Grant>();
  const busy = new Set<string>();
  const availableProviders = ordinaryProvider.array().max(3).parse(ports?.availableProviders ?? ["groq"]);
  const grantScope = (actor: OrdinaryVaultActor, provider: OrdinaryProvider) => sessionScope(actor) + provider;
  const usable = (actor: OrdinaryVaultActor, signal: AbortSignal) =>
    isCurrentStudioVaultActor(actor) && !signal.aborted;
  function prune() {
    for (const [key, value] of forms) if (value.expiresAt <= Date.now()) forms.delete(key);
    for (const [key, value] of grants) if (value.expiresAt <= Date.now()) grants.delete(key);
  }
  function clearOwnGrants(actor: OrdinaryVaultActor) {
    for (const provider of ordinaryProvider.options) grants.delete(grantScope(actor, provider));
  }
  function matchesForm(actor: OrdinaryVaultActor, stamp: string) {
    const form = forms.get(sessionScope(actor));
    return Boolean(form && form.expiresAt > Date.now() && form.stamp === stamp);
  }
  const redact = studioVaultReadiness;

  return async function handle(request: NextRequest) {
    const path = request.nextUrl.pathname;
    const method = request.method;
    const operation =
      path === ordinaryByokReviewPath.credentials && method === "GET" ? "status" :
      path === ordinaryByokReviewPath.credentials && method === "POST" ? "save" :
      path === ordinaryByokReviewPath.credentials && method === "DELETE" ? "remove" :
      path === ordinaryByokReviewPath.readiness && method === "POST" ? "check" :
      path === ordinaryByokReviewPath.generation && method === "POST" ? "send" : null;
    const hosted = ports?.hosted;
    if (!ports || !operation || (process.env.NODE_ENV === "production"
      ? !hosted || request.nextUrl.origin !== "https://tryaftercut.vercel.app"
      : !loopback(request))) return reject("UNAVAILABLE");
    const actor = await verifyStudioVaultActor(request);
    if (!actor) return reject("UNAUTHENTICATED");
    prune();

    try {
      if (operation === "status") {
        const accountStamp = randomBytes(16).toString("hex");
        if (hosted && !await hosted.bind(actor, accountStamp, true)) return reject("UNAVAILABLE");
        const rows = redact(actor, await ports.readMetadata(actor));
        if (!rows || !usable(actor, request.signal)) return reject("UNAVAILABLE");
        const session = sessionScope(actor);
        if (!forms.has(session) && forms.size >= MAX_ENTRIES) return reject("UNAVAILABLE");
        forms.set(session, { stamp: accountStamp, expiresAt: Date.now() + FORM_MS });
        clearOwnGrants(actor);
        return json({ schemaVersion: 1, ok: true, accountStamp, availableProviders, credentials: rows });
      }

      const body = await readBoundedJson(request, 2_048, AbortSignal.any([request.signal, AbortSignal.timeout(4_000)]));
      const common = z.object({ accountStamp: credentialAccountStamp, provider: ordinaryProvider.optional(),
        selection: ordinarySelection.optional() }).safeParse(body);
      if (!common.success || !usable(actor, request.signal)) return reject("INVALID_REQUEST");
      if (hosted) {
        if (!await hosted.bind(actor, common.data.accountStamp, false)) return reject("STALE_VERSION");
        forms.set(sessionScope(actor), { stamp: common.data.accountStamp, expiresAt: Date.now() + FORM_MS });
      }
      if (!matchesForm(actor, common.data.accountStamp)) return reject("STALE_VERSION");

      const provider = operation === "save" || operation === "remove" ? common.data.provider : common.data.selection?.provider;
      if (!provider || (operation !== "remove" && !availableProviders.includes(provider))) return reject("INVALID_REQUEST");
      const scope = accountScope(actor) + provider;
      if (busy.has(scope) || busy.size >= MAX_ENTRIES) return reject("STALE_VERSION");
      busy.add(scope);
      try {
        if (operation === "save" || operation === "remove") {
          const saved = operation === "save" ? saveRequest.safeParse(body) : null;
          const removed = operation === "remove" ? removeRequest.safeParse(body) : null;
          if (!saved?.success && !removed?.success) return reject("INVALID_REQUEST");
          const expectedVersion = saved?.success ? saved.data.expectedVersion : removed?.success ? removed.data.expectedVersion : null;
          const nextVersion = (expectedVersion ?? 0) + 1;
          if (!credentialExpectedVersion.safeParse(nextVersion).success) return reject("STALE_VERSION");
          if (saved?.success && provider === "groq" && !/^gsk_[A-Za-z0-9_-]{24,190}$/u.test(saved.data.key)) return reject("INVALID_REQUEST");
          const envelope = saved?.success ? sealStudioVaultCredential(actor, provider, nextVersion, saved.data.key, ports.keyring) : null;
          if (operation === "save" && !envelope) return reject("INVALID_REQUEST");
          grants.delete(grantScope(actor, provider));
          // No automatic retries: the writer may have committed before a disconnect.
          const result = await ports.compareAndWrite({ actor, provider, expectedVersion, nextVersion, envelope });
          if (result.status === "stale") return reject("STALE_VERSION");
          const rows = redact(actor, [result.row]);
          if (!usable(actor, request.signal) || !rows || rows[0]?.provider !== provider || rows[0].version !== nextVersion ||
              rows[0].status !== (envelope ? "stored-not-verified" : "not-stored")) return reject("UNAVAILABLE");
          return json({ schemaVersion: 1, ok: true, credential: rows[0] });
        }

        const check = operation === "check" ? checkRequest.safeParse(body) : null;
        const send = operation === "send" ? sendRequest.safeParse(body) : null;
        const version = check?.success ? check.data.version : send?.success ? send.data.version : null;
        if (version === null) return reject("INVALID_REQUEST");
        const rows = redact(actor, await ports.readMetadata(actor));
        if (!usable(actor, request.signal) || !rows ||
            !rows.some(row => row.provider === provider && row.status === "stored-not-verified" && row.version === version)) return reject("STALE_VERSION");
        const selected = check?.success ? check.data.selection : send?.success ? send.data.selection : null;
        if (!selected) return reject("INVALID_REQUEST");
        const key: ScopedKey = { actor, selection: selected, version };
        const session = grantScope(actor, provider);
        if (check?.success) {
          grants.delete(session);
          const checkSignal = AbortSignal.any([request.signal, AbortSignal.timeout(4_000)]);
          const currentForm = () => usable(actor, request.signal) && matchesForm(actor, check.data.accountStamp);
          const stillBound = () => !checkSignal.aborted && currentForm();
          if (!currentForm()) return reject("STALE_VERSION");
          const result = await ports.checkExactRoute({ ...key, stillBound }, checkSignal);
          if (!currentForm()) return reject("STALE_VERSION");
          const reason = checkSignal.aborted ? "check-timeout" : result !== true ? result : null;
          if (reason) {
            // Only a current actor's exact saved revision can reach this scoped
            // diagnostic. Preserve the existing code and no-store response.
            return json({ schemaVersion: 1, ok: false, code: "NOT_READY", message: messages.NOT_READY[1],
              reason }, messages.NOT_READY[0]);
          }
          if (grants.size >= MAX_ENTRIES) return reject("UNAVAILABLE");
          const revision = randomBytes(32).toString("hex");
          if (hosted && !await hosted.issue(key, revision)) return reject("STALE_VERSION");
          grants.set(session, { revision, stamp: check.data.accountStamp, version, selection: selected, expiresAt: Date.now() + GRANT_MS });
          return json({ schemaVersion: 1, ok: true, revision, selection: selected, version });
        }
        if (!send?.success) return reject("INVALID_REQUEST");
        if (hosted) {
          if (!await hosted.consume(key, send.data.revision)) return reject("STALE_VERSION");
        } else {
          const grant = grants.get(session);
          if (!grant || grant.expiresAt <= Date.now() || grant.stamp !== send.data.accountStamp ||
              grant.version !== version || grant.revision !== send.data.revision ||
              grant.selection.provider !== selected.provider || grant.selection.model !== selected.model) return reject("STALE_VERSION");
          // Consume before dispatch. A timeout, abort, or invalid result does not
          // restore this grant or automatically retry/fall back.
          grants.delete(session);
          if (!matchesForm(actor, grant.stamp) || !usable(actor, request.signal)) return reject("STALE_VERSION");
        }
        if (!usable(actor, request.signal)) return reject("STALE_VERSION");
        const requestId = randomUUID();
        const signal = AbortSignal.any([request.signal, AbortSignal.timeout(12_000)]);
        const result = releaseResult.safeParse(await ports.dispatchOnce({ ...key, requestId, grantId: send.data.revision, input: send.data.input, signal }));
        if (signal.aborted || !result.success || !result.data.ok || result.data.requestId !== requestId ||
            result.data.generation.provider !== selected.provider || result.data.generation.model !== selected.model ||
            result.data.generation.mode !== "quick") return reject("INVALID_RESPONSE");
        return json(result.data);
      } finally {
        busy.delete(scope);
      }
    } catch {
      return reject("UNAVAILABLE");
    }
  };
}
