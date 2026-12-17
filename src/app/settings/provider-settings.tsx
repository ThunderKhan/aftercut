"use client";

import Link from "next/link";
import { useEffect, useRef, useState, type FormEvent } from "react";

import { useStudioScheme } from "@/browser/studio-appearance";
import { InferenceProviderMark } from "@/components/inference-identity/ProviderModelPicker";
import { credentialProvider } from "@/services/credentials/contract";
import { providerCatalog, type ProviderId } from "@/services/generation/provider-catalog";

import { changeKey, readKeyStatus, type KeyChange, type MutationResult, type VaultStatus } from "./key-status";
import styles from "./settings.module.css";

type Feedback = { kind: "status" | "error" | "field"; text: string };

const actionMessages: Record<MutationResult, Feedback> = {
  saved: { kind: "status", text: "Key saved. It hasn’t been checked with the provider." },
  removed: { kind: "status", text: "Key removed from Aftercut." },
  "signed-out": { kind: "error", text: "Sign in again to manage keys." },
  restricted: { kind: "error", text: "This account can’t manage saved keys." },
  stale: { kind: "error", text: "A newer key change was saved elsewhere. Check the current status before changing it again." },
  invalid: { kind: "error", text: "The key wasn’t saved. Check that you pasted the full key for this provider." },
  unconfirmed: { kind: "error", text: "Aftercut couldn’t confirm the change. Check the current status before trying again." },
};

export function ProviderSettings() {
  const scheme = useStudioScheme();
  const [vault, setVault] = useState<VaultStatus>({ kind: "loading" });
  const [readAttempt, setReadAttempt] = useState(0);
  const [selectedId, setSelectedId] = useState<ProviderId | undefined>(providerCatalog[0]?.id);
  const [pending, setPending] = useState<KeyChange["kind"] | null>(null);
  const [confirmRemove, setConfirmRemove] = useState(false);
  const [feedback, setFeedback] = useState<Feedback | null>(null);
  const password = useRef<HTMLInputElement>(null);
  const removeTrigger = useRef<HTMLButtonElement>(null);
  const keepKey = useRef<HTMLButtonElement>(null);
  const write = useRef<AbortController | null>(null);
  const providerHeading = useRef<HTMLHeadingElement>(null);
  const selected = providerCatalog.find(row => row.id === selectedId);
  const parsedId = credentialProvider.safeParse(selected?.id);
  const account = vault.kind === "ready" && vault.data.configured ? vault.data : null;
  const accountStamp = account?.accountStamp ?? null;
  const existing = account?.credentials.find(row => row.provider === selectedId);
  const canSave = Boolean(accountStamp) && parsedId.success && (account?.availableProviders.includes(parsedId.data) ?? false);
  const busy = pending !== null;
  const fieldError = feedback?.kind === "field" ? feedback.text : null;

  useEffect(() => {
    const request = new AbortController();
    void readKeyStatus(request.signal).then(result => {
      if (!request.signal.aborted) setVault(result);
    });
    return () => request.abort();
  }, [readAttempt]);

  useEffect(() => {
    function clearInput() {
      if (password.current) password.current.value = "";
    }
    // Clear a typed, unsaved key before the browser can suspend this page.
    window.addEventListener("pagehide", clearInput);
    return () => {
      window.removeEventListener("pagehide", clearInput);
      clearInput();
      write.current?.abort();
    };
  }, []);

  useEffect(() => {
    if (confirmRemove) keepKey.current?.focus();
  }, [confirmRemove]);

  function refreshStatus() {
    setVault({ kind: "loading" });
    setReadAttempt(attempt => attempt + 1);
  }

  async function commit(change: KeyChange) {
    if (!parsedId.success || !accountStamp || write.current) return;
    const request = new AbortController();
    write.current = request;
    setPending(change.kind);
    setFeedback(null);
    const outcome = await changeKey(parsedId.data, change, accountStamp, request.signal);
    write.current = null;
    if (request.signal.aborted) return;
    setPending(null);
    setConfirmRemove(false);
    setFeedback(actionMessages[outcome]);
    if (outcome === "signed-out" || outcome === "restricted") {
      setVault({ kind: outcome });
    } else if (outcome !== "invalid") {
      // Read the server's new version (including removal tombstones) before
      // allowing another change. Do not automatically retry a write.
      refreshStatus();
    }
    if (change.kind === "remove" || outcome !== "invalid") providerHeading.current?.focus();
  }

  function submitKey(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!canSave || !parsedId.success || !account || write.current || confirmRemove) return;
    const field = password.current;
    if (!field || !field.value.trim()) {
      setFeedback({ kind: "field", text: "Enter your provider API key." });
      requestAnimationFrame(() => password.current?.focus());
      return;
    }
    const key = field.value;
    if (!/^[!-~]{16,512}$/.test(key)) {
      setFeedback({ kind: "field", text: "Enter the full API key without spaces." });
      requestAnimationFrame(() => password.current?.focus());
      return;
    }
    field.value = "";
    void commit({ kind: "save", key, expectedVersion: account.versions[parsedId.data] ?? null });
  }

  function selectProvider(id: ProviderId) {
    if (write.current || id === selectedId) return;
    if (password.current) password.current.value = "";
    setConfirmRemove(false);
    setFeedback(null);
    setSelectedId(id);
  }

  function cancelRemoval() {
    setConfirmRemove(false);
    requestAnimationFrame(() => removeTrigger.current?.focus());
  }

  return (
    <section className={styles.surface} aria-labelledby="key-settings-title">
      <h2 id="key-settings-title">Provider keys</h2>
      <div className={styles.accountState}>
        {vault.kind === "loading" && <p role="status">Checking key storage…</p>}
        {vault.kind === "signed-out" && (
          <div className={styles.statusRow}>
            <Link href="/login" className={styles.signIn} prefetch={false}>Sign in to manage keys</Link>
            <p>Guest Studio doesn’t require an account or a saved key.</p>
          </div>
        )}
        {vault.kind === "restricted" && <p>Saved keys aren’t available for this account.</p>}
        {vault.kind === "unavailable" && (
          <div className={styles.statusRow}>
            <p>Couldn’t check key storage.</p>
            <button className="guest-quiet" type="button" onClick={refreshStatus}>Check again</button>
          </div>
        )}
        {vault.kind === "ready" && !vault.data.configured && (
          <p>
            Saved key storage is off. A local operator must{" "}
            <a href="https://github.com/ThunderKhan/aftercut/blob/main/docs/evidence/credential-vault/README.md"
              target="_blank" rel="noopener noreferrer" className="guest-text-link">
              configure account storage<span className="sr-only"> (opens in a new tab)</span>
            </a>{" "}first. Guest Studio doesn’t need a key.
          </p>
        )}
        {account && <p>Only the key’s status and fingerprint are shown after saving. Saving a key doesn’t check it with the provider.</p>}
      </div>

      <div className={styles.columns}>
        <ul className={styles.providers} aria-label="Providers">
          {providerCatalog.map(provider => {
            const saved = account?.credentials.find(row => row.provider === provider.id);
            return (
              <li key={provider.id}>
                <button
                  type="button"
                  className={styles.provider}
                  aria-pressed={provider.id === selectedId}
                  aria-controls="selected-provider"
                  disabled={busy}
                  onClick={() => selectProvider(provider.id)}
                >
                  <InferenceProviderMark hostId={provider.id} label={provider.displayName} theme={scheme} />
                  <span>{provider.displayName}</span>
                  {saved && <small>{saved.status === "disabled" ? "Key disabled" : "Key saved"}</small>}
                </button>
              </li>
            );
          })}
        </ul>

        <section className={styles.panel} id="selected-provider" aria-labelledby="provider-name" aria-busy={busy}>
          {selected && (
            <>
              <div className={styles.panelHeader}>
                <h3 id="provider-name" ref={providerHeading} tabIndex={-1}>{selected.displayName}</h3>
                <p className={styles.storage}>
                  {existing ? existing.status === "disabled" ? "Saved key disabled" : "Key saved" :
                    canSave ? "No saved key" : "Key entry unavailable"}
                </p>
              </div>
              {existing && (
                <dl className={styles.fingerprint}>
                  <dt>Fingerprint</dt><dd><code>{existing.fingerprint}</code></dd>
                </dl>
              )}
              {selected.billing === "priced" && (
                <p className={styles.muted}>This model is priced. Generation is disabled, even with a saved key.</p>
              )}
              {selected.id === "custom" && (
                <p className={styles.muted}>Custom providers require an approved connector. This installation doesn’t accept custom endpoints, models or icon uploads.</p>
              )}
              {canSave && (
                <form method="post" noValidate autoComplete="off" className={styles.keyForm} onSubmit={submitKey}>
                  <div className={styles.field}>
                    <label htmlFor="provider-api-key">{existing ? "New API key" : "API key"}</label>
                    <input
                      key={selected.id}
                      id="provider-api-key"
                      ref={password}
                      type="password"
                      autoComplete="off"
                      spellCheck={false}
                      autoCapitalize="none"
                      autoCorrect="off"
                      maxLength={512}
                      disabled={busy || confirmRemove}
                      aria-invalid={fieldError ? true : undefined}
                      aria-describedby={fieldError ? "key-help key-error" : "key-help"}
                      onChange={() => { if (fieldError) setFeedback(null); }}
                      required
                    />
                    <p id="key-help">
                      {existing ? "This will replace the key saved for this provider." : "Paste a key you own for this provider."}{" "}
                      A key is required to save. The provider may charge for requests you choose to run.
                    </p>
                    {fieldError && <p id="key-error" className={styles.error}>{fieldError}</p>}
                  </div>
                  <div className={styles.actions}>
                    <button className="studio-primary" type="submit" disabled={confirmRemove} aria-disabled={busy || undefined}>
                      {existing ? "Replace key" : "Save key"}
                    </button>
                    {pending === "save" && <span className={styles.muted}>Saving…</span>}
                    {existing && !confirmRemove && (
                      <button
                        className="guest-quiet"
                        type="button"
                        ref={removeTrigger}
                        disabled={busy}
                        onClick={() => {
                          if (password.current) password.current.value = "";
                          setConfirmRemove(true);
                        }}
                      >
                        Remove key
                      </button>
                    )}
                  </div>
                </form>
              )}
              {existing && accountStamp && !canSave && !confirmRemove && (
                <button className="guest-quiet" type="button" ref={removeTrigger} disabled={busy} onClick={() => setConfirmRemove(true)}>Remove key</button>
              )}
              {existing && accountStamp && confirmRemove && (
                <div className={styles.confirm} role="group" aria-labelledby="remove-key-title">
                  <h4 id="remove-key-title">Remove the saved key?</h4>
                  <p>This removes the key from Aftercut. It won’t revoke the key at {selected.displayName}.</p>
                  <div className={styles.actions}>
                    <button
                      className="guest-danger"
                      type="button"
                      disabled={busy}
                      onClick={() => void commit({ kind: "remove", expectedVersion: existing.version })}
                    >
                      {pending === "remove" ? "Removing…" : "Remove from Aftercut"}
                    </button>
                    <button className="guest-quiet" type="button" disabled={busy} ref={keepKey} onClick={cancelRemoval}>Keep key</button>
                  </div>
                </div>
              )}
              <p className={feedback?.kind === "error" ? styles.error : "sr-only"} role="alert">
                {feedback?.kind === "error" ? feedback.text : ""}
              </p>
              <p className={feedback?.kind === "status" ? styles.muted : "sr-only"} role="status">
                {feedback?.kind === "status" ? feedback.text : ""}
              </p>
              <section className={styles.models} aria-labelledby="provider-models">
                <h4 id="provider-models">Model catalog</h4>
                {selected.models.length === 0 ? <p>No models are listed for this provider.</p> : (
                  <>
                    <p>Catalog entries aren’t proof that a model can run. Studio shows which choices are available for a generation.</p>
                    <ul>
                      {selected.models.map(model => (
                        <li key={model.id}><strong>{model.displayName}</strong><code>{model.id}</code></li>
                      ))}
                    </ul>
                  </>
                )}
              </section>
            </>
          )}
        </section>
      </div>
    </section>
  );
}
