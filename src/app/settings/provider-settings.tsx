"use client";

import Link from "next/link";
import { useEffect, useRef, useState, type FormEvent } from "react";

import { useStudioScheme } from "@/browser/studio-appearance";
import { InferenceProviderMark } from "@/components/inference-identity/ProviderModelPicker";
import { credentialProvider } from "@/services/credentials/contract";
import { providerCatalog, type ProviderId } from "@/services/generation/provider-catalog";

import { changeKey, readKeyStatus, type KeyChange, type MutationResult, type VaultStatus } from "./key-status";
import { useModelAccess, type ModelAccess } from "./model-access";
import styles from "./settings.module.css";

type Feedback = { kind: "status" | "error" | "field"; text: string };
type CatalogProvider = (typeof providerCatalog)[number];

function storageSummary(vault: VaultStatus): string {
  switch (vault.kind) {
    case "loading": return "Checking saved key storage…";
    case "signed-out": return "Sign in to see which keys this installation can store. Guest Studio doesn’t need a saved key.";
    case "restricted": return "Saved key settings aren’t available for this account.";
    case "unavailable": return "Couldn’t check saved keys. Check again before changing a key.";
    case "ready":
      if (!vault.data.configured) return "Saved key storage is off in this installation.";
      if (vault.data.availableProviders.length === 0) {
        return vault.data.credentials.length > 0
          ? "No providers accept new or replacement keys here. You can still remove a previously saved key."
          : "No providers are enabled for saved keys in this installation.";
      }
      return "Only the key status and fingerprint are shown after saving. Saving a key doesn’t check it with its provider.";
  }
}

function generationSummary(provider: CatalogProvider): string {
  if (provider.billing === "priced") return "Blocked in this preview: priced model.";
  if (provider.models.length === 0) return "No integrated model in this installation.";
  return "Check access to verify the exact model for this account.";
}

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
  const models = useModelAccess(true);
  return <ProviderKeyManager models={models} checkAccess={() => void models.checkAccess()} onKeysChanging={() => models.reset()} standalone />;
}

export function ProviderKeyManager({ models, checkAccess, onKeysChanging, inStudio, standalone }: {
  models: ModelAccess;
  checkAccess: () => void;
  onKeysChanging: () => void;
  inStudio?: boolean;
  standalone?: boolean;
}) {
  const scheme = useStudioScheme();
  const [vault, setVault] = useState<VaultStatus>({ kind: "loading" });
  const [readAttempt, setReadAttempt] = useState(0);
  const [selectedId, setSelectedId] = useState<ProviderId>();
  const [pending, setPending] = useState<KeyChange["kind"] | null>(null);
  const [confirmRemove, setConfirmRemove] = useState(false);
  const [editingKey, setEditingKey] = useState(false);
  const [feedback, setFeedback] = useState<Feedback | null>(null);
  const password = useRef<HTMLInputElement>(null);
  const editTrigger = useRef<HTMLButtonElement>(null);
  const removeTrigger = useRef<HTMLButtonElement>(null);
  const keepKey = useRef<HTMLButtonElement>(null);
  const write = useRef<AbortController | null>(null);
  const providerHeading = useRef<HTMLHeadingElement>(null);
  const storageStatus = useRef<HTMLParagraphElement>(null);
  const focusProvider = useRef(false);
  const account = vault.kind === "ready" && vault.data.configured ? vault.data : null;
  const accountStamp = account?.accountStamp ?? null;
  const canStore = (id: ProviderId) => Boolean(accountStamp) &&
    providerCatalog.some(provider => provider.id === id && provider.credentialMode === "byok") &&
    (account?.availableProviders.includes(id) ?? false);
  const editableProviders = providerCatalog.filter(provider => provider.billing !== "priced" && canStore(provider.id));
  const previouslySaved = providerCatalog.filter(provider => !editableProviders.includes(provider) &&
    account?.credentials.some(row => row.provider === provider.id));
  const managed = [...editableProviders, ...previouslySaved];
  const catalog = providerCatalog.filter(provider => !managed.includes(provider));
  // The first eligible key panel is a reading default, not an inference
  // selection. Do not open the priced provider automatically, even if stored.
  const selected = selectedId === undefined
    ? managed.find(provider => provider.billing !== "priced")
    : providerCatalog.find(provider => provider.id === selectedId);
  const parsedId = credentialProvider.safeParse(selected?.id);
  const existing = account?.credentials.find(row => row.provider === selected?.id);
  const canSave = parsedId.success && canStore(parsedId.data);
  const busy = pending !== null;
  const showKeyForm = canSave && (!standalone || editingKey);
  const fieldError = feedback?.kind === "field" ? feedback.text : null;
  const keyStatus = pending === "save" ? "Saving the key…" : pending === "remove" ? "Removing the key…" :
    feedback?.kind === "status" ? feedback.text : "";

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

  useEffect(() => {
    if (standalone && showKeyForm) password.current?.focus();
  }, [showKeyForm, standalone]);

  useEffect(() => {
    if (!focusProvider.current) return;
    focusProvider.current = false;
    providerHeading.current?.focus();
  }, [selectedId]);

  function refreshStatus() {
    setVault({ kind: "loading" });
    setReadAttempt(attempt => attempt + 1);
  }

  async function commit(change: KeyChange) {
    if (!parsedId.success || !accountStamp || write.current) return;
    const request = new AbortController();
    onKeysChanging();
    write.current = request;
    setSelectedId(parsedId.data);
    setPending(change.kind);
    setFeedback(null);
    const outcome = await changeKey(parsedId.data, change, accountStamp, request.signal);
    write.current = null;
    if (request.signal.aborted) return;
    setPending(null);
    setConfirmRemove(false);
    setFeedback(actionMessages[outcome]);
    if (standalone && (outcome === "saved" || outcome === "removed" || outcome === "signed-out" || outcome === "restricted")) {
      setEditingKey(false);
    }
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

  function selectProvider(id: ProviderId, fromCatalog: boolean) {
    if (write.current) return;
    if (id === selected?.id) {
      if (fromCatalog) providerHeading.current?.focus();
      return;
    }
    if (password.current) password.current.value = "";
    setConfirmRemove(false);
    setEditingKey(false);
    setFeedback(null);
    focusProvider.current = fromCatalog;
    setSelectedId(id);
  }

  function providerOption(provider: CatalogProvider, fromCatalog: boolean) {
    const saved = account?.credentials.find(row => row.provider === provider.id);
    const id = "provider-option-" + provider.id;
    const caption = saved ? saved.status === "disabled" ? "Key disabled" : "Key saved" :
      canStore(provider.id) ? provider.billing === "priced" ? "Key storage only · generation blocked" : "Can save a key" :
        provider.billing === "priced" ? "Generation blocked: priced model" :
          provider.models.length === 0 ? "Not integrated here" : "Saved keys not available here";
    return (
      <li key={provider.id}>
        <button type="button" className={styles.provider} aria-pressed={provider.id === selected?.id}
          aria-labelledby={id} aria-describedby={id + "-status"}
          aria-controls={selected ? "selected-provider" : undefined}
          disabled={busy} onClick={() => selectProvider(provider.id, fromCatalog)}>
          <InferenceProviderMark hostId={provider.id} label={provider.displayName} theme={scheme} />
          <span id={id}>{provider.displayName}</span>
          <small id={id + "-status"}>{caption}</small>
        </button>
      </li>
    );
  }

  function cancelRemoval() {
    setConfirmRemove(false);
    requestAnimationFrame(() => removeTrigger.current?.focus());
  }

  const modelAccess = account && models.enabled && <section className={styles.access} aria-label="Model access">
    <h3>Model access</h3>
    <p>Refresh checks eligible providers with your saved keys. It sends no release copy and uses no generation attempt.</p>
    <button className="guest-quiet" type="button" disabled={busy || models.access.state === "checking"} onClick={checkAccess}>
      {models.access.state === "ready" ? "Refresh access" : "Check account access"}
    </button>
    <p role="status">{models.message}</p>
    {models.groups.map(group => <div key={group.id}>
      <strong>{group.label}</strong>
      <p>{group.note ?? "Selectable in Studio"}</p>
      {group.models.map(model => <code key={model.id}>{model.id}</code>)}
      {!!group.candidates?.length && <details>
        <summary>{group.candidateLabel} ({group.candidates.length})</summary>
        <ul>{group.candidates.map(id => <li key={id}><code>{id}</code></li>)}</ul>
      </details>}
    </div>)}
  </section>;

  const standaloneManagedSelection = Boolean(standalone && selected && managed.includes(selected));
  const showGeneration = !standaloneManagedSelection || !modelAccess || selected?.billing === "priced" ||
    selected?.models.length === 0;
  const integratedModels = selected && (selected.models.length === 0
    ? <p>No models are listed for this provider.</p>
    : <>
      <p>Catalog entries aren’t proof that a model can run. Studio shows which choices are available for a generation.</p>
      <ul>
        {selected.models.map(model => (
          <li key={model.id}><strong>{model.displayName}</strong><code>{model.id}</code></li>
        ))}
      </ul>
    </>);

  return (
    <section className={styles.surface} data-standalone={standalone || undefined} aria-labelledby="key-settings-title">
      <h2 id="key-settings-title">Provider keys</h2>
      <div className={styles.accountState}>
        <p ref={storageStatus} tabIndex={-1} role="status">
          {standalone && vault.kind === "signed-out" ? "Guest Studio doesn’t need a saved key." : storageSummary(vault)}
        </p>
        {vault.kind === "signed-out" && (
          <Link href="/login" className={styles.signIn} prefetch={false} target={inStudio ? "_blank" : undefined} rel="noopener noreferrer">
            Sign in to manage keys{inStudio && <span className="sr-only"> (opens in a new tab)</span>}
          </Link>
        )}
        {vault.kind === "unavailable" && (
          <button className="guest-quiet" type="button" onClick={() => {
            refreshStatus();
            storageStatus.current?.focus();
          }}>Check again</button>
        )}
        {vault.kind === "ready" && !vault.data.configured && (
          <a href="https://github.com/ThunderKhan/aftercut/blob/main/docs/evidence/credential-vault/README.md"
            target="_blank" rel="noopener noreferrer" className="guest-text-link">
            Local operator setup<span className="sr-only"> (opens in a new tab)</span>
          </a>
        )}
      </div>
      {modelAccess}
      <p className={keyStatus ? styles.status : "sr-only"} role="status">{keyStatus}</p>
      <p className={feedback?.kind === "error" ? styles.error : "sr-only"} role="alert">
        {feedback?.kind === "error" ? feedback.text : ""}
      </p>

      {(managed.length > 0 || selected) && <div className={styles.columns} data-with-list={managed.length > 0}>
        {managed.length > 0 &&
          <ul className={styles.providers} aria-label="Providers with saved keys or key actions">
            {managed.map(provider => providerOption(provider, false))}
          </ul>}
        {selected && (
          <section className={styles.panel} id="selected-provider" aria-labelledby="provider-name" aria-busy={busy}>
            <h3 id="provider-name" ref={providerHeading} tabIndex={-1}>{selected.displayName}</h3>
            {(!standaloneManagedSelection || showGeneration) && <dl className={styles.capabilities}>
              {!standaloneManagedSelection && <div>
                <dt>Saved key</dt>
                <dd>{existing ? existing.status === "disabled" ? "Saved key disabled" : "Key saved" :
                  canSave ? "No saved key" : vault.kind === "loading" ? "Checking…" : "Unavailable here"}</dd>
              </div>}
              {showGeneration && <div>
                <dt>Generation</dt>
                <dd>{generationSummary(selected)}</dd>
              </div>}
            </dl>}
            {existing && (
              <dl className={styles.fingerprint}>
                <dt>Fingerprint</dt><dd><code>{existing.fingerprint}</code></dd>
              </dl>
            )}
            {existing && account && !canSave && (
              <p className={styles.muted}>You can remove this key, but this installation doesn’t accept a replacement.</p>
            )}
            {selected.id === "custom" && (
              <p className={styles.muted}>Custom providers require an approved connector. This installation doesn’t accept custom endpoints, models or icon uploads.</p>
            )}
            {standalone && canSave && !showKeyForm && (
              <button className="guest-quiet" ref={editTrigger} type="button" disabled={busy}
                onClick={() => { setFeedback(null); setEditingKey(true); }}>
                {existing ? "Manage key" : "Add key"}
              </button>
            )}
            {showKeyForm && (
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
                  {standalone && !confirmRemove && (
                    <button className="guest-quiet" type="button" disabled={busy} onClick={() => {
                      if (password.current) password.current.value = "";
                      setFeedback(null);
                      setEditingKey(false);
                      requestAnimationFrame(() => editTrigger.current?.focus());
                    }}>Cancel</button>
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
            {standalone ? (
              <details key={selected.id} className={styles.modelDisclosure}>
                <summary>Integrated models</summary>
                <div className={styles.models}>{integratedModels}</div>
              </details>
            ) : (
              <section className={styles.models} aria-labelledby="provider-models">
                <h4 id="provider-models">Integrated models</h4>
                {integratedModels}
              </section>
            )}
          </section>
        )}
      </div>}

      {catalog.length > 0 && (
        <details className={styles.catalog}>
          <summary>Browse provider catalog</summary>
          <p>These listings do not confirm model access, price or quota.</p>
          <ul className={styles.catalogProviders} aria-label="Other providers">
            {catalog.map(provider => providerOption(provider, true))}
          </ul>
        </details>
      )}
    </section>
  );
}
