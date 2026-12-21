"use client";

import { describeReadinessIssue } from "@/services/credentials/connection-feedback";
import { useOrdinaryModelAccess } from "./ordinary-model-access";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useId, useRef, useState, type FormEvent } from "react";
import { z } from "zod";

import { useStudioScheme } from "@/browser/studio-appearance";
import { broadcastStudioProviderKeyChange } from "@/browser/studio-provider-key-changes";
import { InferenceProviderMark } from "@/components/inference-identity/ProviderModelPicker";
import { credentialAccountStamp, credentialExpectedVersion, credentialKey } from "@/services/credentials/contract";
import { briefProviderBrandMarks } from "@/services/identity/asset-manifest";
import styles from "./settings.module.css";

const endpoint = "/api/studio/provider-keys";
const providerSchema = z.enum(["groq", "google", "openrouter"]);
type Provider = z.infer<typeof providerSchema>;
const labels: Record<Provider, string> = { groq: "Groq", google: "Gemini", openrouter: "OpenRouter" };
const credential = z.object({
  provider: providerSchema,
  status: z.enum(["stored-not-verified", "not-stored"]),
  version: credentialExpectedVersion,
});
const result = { schemaVersion: z.literal(1), ok: z.literal(true) };
const inventory = z.object({
  ...result,
  accountStamp: credentialAccountStamp,
  availableProviders: z.array(providerSchema).max(3),
  credentials: z.array(credential).max(3),
});
const mutation = z.object({ ...result, credential });
type Inventory = z.infer<typeof inventory>;
type Vault =
  | { kind: "loading" | "signed-out" | "verification-required" | "unavailable" }
  | { kind: "ready"; data: Inventory };

function request(method: "GET" | "POST" | "DELETE", signal: AbortSignal, body?: object) {
  return fetch(endpoint, {
    method, signal, cache: "no-store", credentials: "same-origin", mode: "same-origin", redirect: "error",
    ...(body ? { headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) } : {}),
  });
}

async function readVault(signal: AbortSignal): Promise<Vault> {
  try {
    const response = await request("GET", signal);
    if (response.status === 401) return { kind: "signed-out" };
    if (response.status === 403) return { kind: "verification-required" };
    if (response.ok) {
      const parsed = inventory.safeParse(await response.json());
      if (parsed.success) return { kind: "ready", data: parsed.data };
    }
  } catch { /* No trusted inventory: leave all write actions unavailable. */ }
  return { kind: "unavailable" };
}

export function OrdinaryProviderKeys({ onKeysChanging }: { onKeysChanging?: () => void } = {}) {
  const id = useId();
  const scheme = useStudioScheme();
  const [vault, setVault] = useState<Vault>({ kind: "loading" });
  const [refresh, setRefresh] = useState(0);
  const [provider, select] = useState<Provider>();
  const [busy, setBusy] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const [feedback, setFeedback] = useState<{ text: string; error?: true }>();
  const input = useRef<HTMLInputElement>(null);
  const keep = useRef<HTMLButtonElement>(null);
  const remove = useRef<HTMLButtonElement>(null);
  const regionHeading = useRef<HTMLHeadingElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const writing = useRef<AbortController | null>(null);
  const pendingFocus = useRef<{ origin: Element | null; input: boolean } | null>(null);

  const account = vault.kind === "ready" ? vault.data : null;
  const connection = useOrdinaryModelAccess(true, account ?? undefined);
  const checking = connection.access.state === "checking";
  const available = account ? [...new Set(account.availableProviders)] : [];
  const selected = provider && available.includes(provider) ? provider : available[0];
  const row = account?.credentials.find(key => key.provider === selected);
  const stored = row?.status === "stored-not-verified";

  useEffect(() => {
    const controller = new AbortController();
    void readVault(controller.signal).then(next => {
      if (!controller.signal.aborted) setVault(next);
    });
    return () => controller.abort();
  }, [refresh]);
  useEffect(() => {
    const clear = () => { if (input.current) input.current.value = ""; };
    window.addEventListener("pagehide", clear);
    return () => {
      window.removeEventListener("pagehide", clear);
      clear();
      writing.current?.abort();
    };
  }, []);
  useEffect(() => { if (confirm) keep.current?.focus(); }, [confirm]);
  useEffect(() => {
    if (busy || !pendingFocus.current) return;
    const { origin, input: shouldRetry } = pendingFocus.current;
    pendingFocus.current = null;
    const focused = document.activeElement;
    if (focused !== origin && focused !== document.body) return;
    ((shouldRetry ? input.current : heading.current) ?? regionHeading.current)?.focus();
  }, [busy]);

  async function change(key?: string) {
    if (checking || !account || !selected || writing.current || (key === undefined && (!row || !stored))) return;
    const controller = new AbortController();
    const focused = document.activeElement;
    connection.reset();
    onKeysChanging?.();
    writing.current = controller;
    setBusy(true);
    setConfirm(false);
    setFeedback(undefined);
    let updated: z.infer<typeof credential> | undefined;
    let message: { text: string; error?: true } = {
      text: "Couldn’t confirm the change. Check the saved key status before trying again.", error: true,
    };
    try {
      const response = await request(key === undefined ? "DELETE" : "POST", controller.signal, {
        schemaVersion: 1, accountStamp: account.accountStamp, provider: selected,
        expectedVersion: row?.version ?? null, ...(key !== undefined ? { key } : {}),
      });
      if (response.ok) {
        const parsed = mutation.safeParse(await response.json());
        if (parsed.success && parsed.data.credential.provider === selected &&
            parsed.data.credential.version === (row?.version ?? 0) + 1 &&
            parsed.data.credential.status === (key === undefined ? "not-stored" : "stored-not-verified")) {
          updated = parsed.data.credential;
          message = { text: key === undefined ? "Key removed." : "Key saved." };
          if (!controller.signal.aborted) broadcastStudioProviderKeyChange();
        }
      } else if (response.status === 409) {
        message = { text: "Your account or saved key changed. Check the updated status before trying again.", error: true };
      } else if (response.status === 401 || response.status === 403) {
        message = { text: "Verify your Studio sign-in before managing keys.", error: true };
      }
    } catch { /* Never retry a write automatically or show server-supplied error text. */ }
    if (controller.signal.aborted) return;
    setFeedback(message);
    // Use the original session stamp and the exact revision acknowledged by
    // the write. A fresh inventory GET could bind this click to another user.
    const latest: Vault = updated ? { kind: "ready", data: {
      ...account, credentials: [...account.credentials.filter(item => item.provider !== selected), updated],
    } } : await readVault(controller.signal);
    if (controller.signal.aborted) return;
    pendingFocus.current = { origin: focused, input: Boolean(message.error && key !== undefined) };
    setVault(latest);
    writing.current = null;
    setBusy(false);
    if (updated?.status === "stored-not-verified") {
      void connection.checkAccess("retry", undefined, { ...account, credentials: [updated] });
    }
  }

  function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const field = input.current;
    if (!field || writing.current || confirm) return;
    const key = field.value;
    field.value = "";
    if (!credentialKey.safeParse(key).success) {
      setFeedback({ text: "Enter the full API key without spaces.", error: true });
      field.focus();
      return;
    }
    void change(key);
  }

  return <section className={styles.surface} data-standalone="true" aria-labelledby={id + "-title"}>
    <h2 id={id + "-title"} ref={regionHeading} tabIndex={-1}>Provider keys</h2>
    {vault.kind === "loading" && <p className={styles.status} role="status">Checking saved keys…</p>}
    {vault.kind === "signed-out" && <div className={styles.accountState}>
      <p>Sign in to manage your provider keys.</p>
      <Link className={styles.signIn} href="/login" prefetch={false}>Sign in</Link>
    </div>}
    {vault.kind === "verification-required" && <div className={styles.accountState}>
      <p>This Studio session isn’t verified for provider keys. Sign in again and complete any verification.</p>
      <Link className={styles.signIn} href="/login" prefetch={false}>Sign in</Link>
    </div>}
    {vault.kind === "unavailable" && <div className={styles.accountState}>
      <p>Saved keys aren’t available right now.</p>
      <button type="button" className="guest-quiet" onClick={() => {
        setVault({ kind: "loading" });
        setRefresh(count => count + 1);
      }}>Check again</button>
    </div>}
    {account && !selected && <p className={styles.status}>No providers are enabled for saved keys here.</p>}
    {selected && <>
      <p className={styles.muted}>
        Saving a key checks its model with the provider. Checks send no release text. Generation uses your provider account and may incur charges.
      </p>
      <button type="button" className="guest-quiet" disabled={busy || confirm || connection.coolingDown || checking ||
        !account?.credentials.some(key => key.status === "stored-not-verified")}
        onClick={() => void connection.checkAccess("retry")}>Check model access</button>
      <p className={styles.muted} aria-live="polite">
        {connection.access.state === "checking" ? "Checking models…" : connection.accessExpired ? "Check again to refresh access." : connection.message}
      </p>
      <ul className={styles.providers} aria-label="Providers">
        {available.map(option => {
          const providerId = id + "-" + option;
          const issue = describeReadinessIssue(connection.readinessIssues[option]);
          const optionSaved = account?.credentials.some(key => key.provider === option && key.status === "stored-not-verified");
          return <li key={option}>
            <button type="button" className={styles.provider} aria-pressed={option === selected}
              aria-labelledby={providerId} aria-describedby={providerId + "-status"}
              aria-controls={id + "-provider"} disabled={busy} onClick={() => {
                if (input.current) input.current.value = "";
                setConfirm(false);
                setFeedback(undefined);
                select(option);
              }}>
              {option === "groq" || option === "google"
                ? <Image src={briefProviderBrandMarks[option].path} alt="" width={28} height={28} unoptimized />
                : <InferenceProviderMark hostId={option} theme={scheme} />}
              <span id={providerId}>{labels[option]}</span>
              <small id={providerId + "-status"}>{optionSaved ? connection.grants[option] && !connection.accessExpired ? "Model verified" : issue?.text ?? "Key saved" : "No key saved"}</small>
            </button>
          </li>;
        })}
      </ul>
      <div className={styles.panel} id={id + "-provider"} aria-busy={busy}>
        <h3 tabIndex={-1} ref={heading}>{labels[selected]} API key</h3>
        <form className={styles.keyForm} method="post" onSubmit={save}>
          <div className={styles.field}>
            <label htmlFor={id + "-key"}>{stored ? "Replacement API key" : "API key"}</label>
            <input key={selected} ref={input} id={id + "-key"} type="password" autoComplete="off"
              autoCapitalize="none" spellCheck={false} maxLength={512} required disabled={busy || checking || confirm} />
          </div>
          <div className={styles.actions}>
            <button type="submit" className="studio-primary" disabled={busy || checking || confirm}>{stored ? "Replace key" : "Save key"}</button>
            {stored && !confirm && <button ref={remove} type="button" className="guest-quiet" disabled={busy || checking}
              onClick={() => { if (input.current) input.current.value = ""; setConfirm(true); }}>Remove key</button>}
          </div>
        </form>
        {stored && confirm && <div className={styles.confirm}>
          <p>Remove the saved {labels[selected]} key from Aftercut?</p>
          <div className={styles.actions}>
            <button ref={keep} type="button" className="guest-quiet" onClick={() => {
              setConfirm(false);
              requestAnimationFrame(() => remove.current?.focus());
            }}>Keep key</button>
            <button type="button" className="guest-danger" onClick={() => void change()}>Confirm removal</button>
          </div>
        </div>}
      </div>
    </>}
    {busy && !feedback && <p className={styles.status} role="status">Updating saved key…</p>}
    {feedback && <p className={feedback.error ? styles.error : styles.status} role={feedback.error ? "alert" : "status"}>{feedback.text}</p>}
  </section>;
}
