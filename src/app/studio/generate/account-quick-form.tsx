"use client";

import { useEffect, useId, useRef, useState, type FormEvent } from "react";
import Link from "next/link";

import { readKeyStatus, type VaultStatus } from "@/app/settings/key-status";
import { useStudioScheme } from "@/browser/studio-appearance";
import { InferenceIdentity } from "@/components/inference-identity/InferenceIdentity";
import {
  ProviderModelPicker, type ProviderPickerGroup, type ProviderPickerSelection,
} from "@/components/inference-identity/ProviderModelPicker";
import {
  byokPublicInput, byokRequest, byokStatus, byokTopicLength, type ByokPublicInput, type ReadyAccess,
} from "@/services/generation/byok-quick";
import { providerCatalog } from "@/services/generation/provider-catalog";
import { resolveProviderIdentity } from "@/services/identity/registry";
import { releaseResult, type ReleaseResult } from "@/services/release-contract";

import { AccountQuickReview } from "./account-quick-review";
import styles from "./account-quick.module.css";

type Access = ReadyAccess | { state: "unchecked" | "checking" | "closed" | "sign-in" | "spent" };
const statusCopy: Record<Access["state"], string> = {
  unchecked: "Check your account to see which models you can use.",
  checking: "Checking account access…",
  closed: "Live generation isn’t configured here. You can still edit the release details above.",
  "sign-in": "Sign in to the authorized account and complete verification before connecting a key.",
  ready: "Choose a model verified in your saved-key catalog. The account allowance covers one generation attempt per UTC day.",
  spent: "The local allowance has been used, has expired, or is unavailable. You can keep editing.",
};

function pickerGroups(access: Access, catalogCandidates: Readonly<Record<string, readonly string[]>>): ProviderPickerGroup[] {
  return providerCatalog.filter(row => row.id === "groq" || row.id === "google" || row.id === "openrouter").map(row => {
    const models = access.state === "ready" ? access.selections.filter(pair => pair.provider === row.id).map(pair => ({
      id: pair.model,
      label: row.models.find(model => model.id === pair.model)?.displayName ?? pair.model,
      availability: "selectable" as const,
    })) : [];
    return { id: row.id, label: row.displayName, models,
      candidates: (catalogCandidates[row.id] ?? []).filter(id => !models.some(model => model.id === id)),
      candidateLabel: row.id === "openrouter" ? "Listed at zero price on last refresh, not verified for your account" :
        "Published free tier, not verified for your account",
      ...(models.length ? {} : { note: "No verified free model available. Check your saved key and refresh access." }) };
  });
}

export function AccountQuickForm({ mayCheckAccess }: { mayCheckAccess: boolean }) {
  const scheme = useStudioScheme();
  const prefix = useId();
  const [catalogCandidates, setCatalogCandidates] = useState<Readonly<Record<string, readonly string[]>>>({});
  const [access, setAccess] = useState<Access>({ state: mayCheckAccess ? "unchecked" : "closed" });
  const [vault, setVault] = useState<VaultStatus | null>(null);
  const [choice, setChoice] = useState<ProviderPickerSelection | null>(null);
  const [singleUse, setSingleUse] = useState(false);
  const [topic, setTopic] = useState("");
  const [type, setType] = useState("");
  const [language, setLanguage] = useState<ByokPublicInput["language"]>("en");
  const [consent, setConsent] = useState(false);
  const [pending, setPending] = useState(false);
  const [problem, setProblem] = useState("");
  const [result, setResult] = useState<Extract<ReleaseResult, { ok: true }> | null>(null);
  const keyInput = useRef<HTMLInputElement>(null);
  const operation = useRef<AbortController | null>(null);
  const outcomeHeading = useRef<HTMLHeadingElement>(null);

  const selected = choice && access.state === "ready" ? access.selections.find(row =>
    row.provider === choice.providerId && row.model === choice.modelId) : undefined;
  const host = result?.generation.provider ?? selected?.provider;
  const providerName = host ? resolveProviderIdentity(host, "light").name : "";
  const account = vault?.kind === "ready" && vault.data.configured ? vault.data : null;
  const saved = selected && account?.accountStamp && account.availableProviders.includes(selected.provider) ?
    account.credentials.find(row => row.provider === selected.provider && row.status === "configured" &&
      account.versions[row.provider] === row.version) : undefined;
  const usingSaved = Boolean(saved && !singleUse);

  // Never restore a provider key, consent or a prior account grant on navigation.
  useEffect(() => {
    function leave() {
      const active = operation.current;
      operation.current = null;
      active?.abort();
      if (keyInput.current) keyInput.current.value = "";
      setConsent(false);
      setPending(false);
      setChoice(null);
      setSingleUse(false);
      setVault(null);
      setAccess({ state: mayCheckAccess ? "unchecked" : "closed" });
      if (active) setProblem("The request was interrupted. Check your account before trying again.");
    }
    window.addEventListener("pagehide", leave);
    return () => {
      window.removeEventListener("pagehide", leave);
      operation.current?.abort();
    };
  }, [mayCheckAccess]);
  useEffect(() => { if (result) outcomeHeading.current?.focus(); }, [result]);

  function choose(next: ProviderPickerSelection | null) {
    if (keyInput.current) keyInput.current.value = "";
    setConsent(false);
    setSingleUse(false);
    setProblem("");
    setChoice(next);
  }

  function resetSelection() {
    choose(null);
    setVault(null);
  }

  async function checkAccess() {
    if (operation.current || access.state === "checking" || pending || result) return;
    const controller = new AbortController();
    operation.current = controller;
    resetSelection();
    setCatalogCandidates({});
    setAccess({ state: "checking" });
    try {
      const response = await fetch("/api/generate", {
        method: "GET", mode: "same-origin", credentials: "same-origin", cache: "no-store",
        redirect: "error", referrerPolicy: "strict-origin", signal: controller.signal,
      });
      const status = byokStatus.safeParse(await response.json());
      if (controller.signal.aborted) return;
      if (!response.ok || !status.success) {
        setAccess({ state: "closed" });
        setProblem("Couldn’t check the configured account. Try checking again.");
        return;
      }
      // A missing vault never triggers a provider check or a silent key substitution.
      const data = status.data;
      const keys = data.state === "ready" ? await readKeyStatus(controller.signal) : null;
      if (controller.signal.aborted) return;
      if (data.state !== "ready") {
        setVault(keys);
        setAccess(data);
        return;
      }
      const savedKeys = keys?.kind === "ready" ? keys.data : null;
      const selections = await Promise.all(data.selections.map(async selection => {
        const credential = savedKeys?.credentials.find(row => row.provider === selection.provider && row.status === "configured");
        if (!credential || !savedKeys?.accountStamp || !savedKeys.availableProviders.includes(selection.provider)) return null;
        try {
          const result = await fetch("/api/generate/models", {
            method: "POST", mode: "same-origin", credentials: "same-origin", cache: "no-store", redirect: "error",
            headers: { "Content-Type": "application/json" }, signal: controller.signal,
            body: JSON.stringify({ selection, profileRevision: data.profileRevision, version: credential.version, accountStamp: savedKeys.accountStamp }),
          });
          const catalog: unknown = await result.json();
          if (!result.ok || !catalog || typeof catalog !== "object" ||
              !("schemaVersion" in catalog) || catalog.schemaVersion !== 1 || !("state" in catalog)) return null;
          const candidates = "candidates" in catalog && Array.isArray(catalog.candidates)
            ? catalog.candidates.slice(0, 32).filter((id): id is string => typeof id === "string" && id.length <= 160 &&
                /^[A-Za-z0-9][A-Za-z0-9._\/:\-]{0,159}(?![\s\S])/u.test(id)) : [];
          return { provider: selection.provider, allowed: catalog.state === "listed" ? selection : null, candidates };
        } catch {
          return null;
        }
      }));
      if (controller.signal.aborted) return;
      setVault(keys);
      const available = selections.flatMap(row => row?.allowed ? [row.allowed] : []);
      setCatalogCandidates(Object.fromEntries(selections.flatMap(row => row ? [[row.provider, row.candidates] as const] : [])));
      setAccess({ ...data, selections: available });
      if (!available.length) setProblem("No approved model could be verified in your saved-key catalogs. Check your keys in Settings and refresh.");
    } catch {
      if (!controller.signal.aborted) {
        setAccess({ state: "closed" });
        setProblem("Couldn’t check account access. No provider request was made.");
      }
    } finally {
      if (operation.current === controller) operation.current = null;
    }
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (operation.current || pending || result || access.state !== "ready" || !selected || !consent) return;
    const input = byokPublicInput.safeParse({ topic, ...(type ? { type } : {}), language });
    const secretField = keyInput.current;
    const credential = usingSaved && saved && account?.accountStamp ?
      { source: "saved", version: saved.version, accountStamp: account.accountStamp } :
      { source: "once", key: secretField?.value };
    if (secretField) secretField.value = "";
    setConsent(false);
    if (!input.success) {
      setProblem("Enter a short public topic without credentials, URLs, line breaks or angle brackets.");
      return;
    }
    const parsed = byokRequest.safeParse({
      schemaVersion: 2, profileRevision: access.profileRevision, consent, input: input.data, selection: selected, credential,
    });
    if (!parsed.success) {
      setProblem("Check the selected provider and key before continuing.");
      return;
    }

    const controller = new AbortController();
    operation.current = controller;
    setPending(true);
    setProblem("");
    try {
      const response = await fetch("/api/generate", {
        method: "POST",
        mode: "same-origin",
        credentials: "same-origin",
        referrerPolicy: "strict-origin",
        cache: "no-store",
        redirect: "error",
        signal: controller.signal,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(parsed.data),
      });
      const parsedResult = releaseResult.safeParse(await response.json());
      if (controller.signal.aborted) return;
      if (response.ok && parsedResult.success && parsedResult.data.ok &&
          parsedResult.data.generation.provider === selected.provider &&
          parsedResult.data.generation.model === selected.model && parsedResult.data.generation.mode === "quick") {
        setResult(parsedResult.data);
        setAccess({ state: "spent" });
        setVault(null);
      } else {
        resetSelection();
        setAccess({ state: "unchecked" });
        setProblem(parsedResult.success && !parsedResult.data.ok ? parsedResult.data.message :
          "No valid provider result was received. Check the request allowance before trying again.");
      }
    } catch {
      if (!controller.signal.aborted) {
        resetSelection();
        setAccess({ state: "unchecked" });
        setProblem("The connection ended before a result arrived. The provider may already have received the request.");
      }
    } finally {
      if (operation.current === controller) {
        operation.current = null;
        setPending(false);
      }
    }
  }

  function stopWaiting() {
    operation.current?.abort();
    operation.current = null;
    setPending(false);
    resetSelection();
    setAccess({ state: "unchecked" });
    setProblem("Stopped waiting here. The provider may already have received the request; it won’t be repeated automatically.");
  }

  // A receipt identifies one sent brief. Keep it attached while the returned
  // copy is edited. A new brief opens separately and never replaces this kit.
  const fixedBrief = pending || result !== null;
  return (
    <div className={styles.layout}>
      <form className={styles.panel} method="post" onSubmit={event => void submit(event)}
        aria-labelledby={prefix + "-draft"}>
        <h2 id={prefix + "-draft"}>Release details</h2>
        <p>Work here without connecting a provider. This account draft stays in this tab and isn’t saved to Guest Studio or cloud storage.</p>
        <label className={styles.field}>
          <span>Public topic</span>
          <input value={topic} onChange={event => { setTopic(event.currentTarget.value); setConsent(false); }} required maxLength={byokTopicLength}
            autoComplete="off" disabled={fixedBrief} aria-describedby={prefix + "-topic-help"} />
          <small id={prefix + "-topic-help"}>Use a public topic only. Leave out URLs, keys and private notes.</small>
        </label>
        <div className={styles.options}>
          <label className={styles.field}>
            <span>Release format</span>
            <select value={type} onChange={event => { setType(event.currentTarget.value); setConsent(false); }} disabled={fixedBrief}>
              <option value="">No format</option>
              <option value="song">Song</option><option value="film">Film</option>
              <option value="music-video">Music video</option><option value="trailer">Trailer</option>
            </select>
          </label>
          <label className={styles.field}>
            <span>Output language</span>
            <select value={language} onChange={event => {
              setLanguage(event.currentTarget.value === "hi" ? "hi" : "en");
              setConsent(false);
            }} disabled={fixedBrief}>
              <option value="en">English</option><option value="hi">Hindi</option>
            </select>
          </label>
        </div>
        <section className={styles.provider} aria-labelledby={prefix + "-provider"}>
          <h3 id={prefix + "-provider"}>Provider settings</h3>
          <p role="status" className={styles.status}>{result ? "These are the details sent to " + providerName + ". Review the returned copy below." :
            pending ? "Waiting for " + providerName + " to send a response…" : statusCopy[access.state]}</p>
          {result && <Link href="/studio/generate" prefetch={false} target="_blank" rel="noopener noreferrer">Start a separate draft (opens in a new tab)</Link>}
          {!result && !pending && <>
            {access.state === "closed" && (
              <a href="https://github.com/ThunderKhan/aftercut/blob/main/docs/BYOK-OWNER-PREVIEW.MD" target="_blank" rel="noopener noreferrer">
                Owner setup for Linux or WSL (opens in a new tab)
              </a>
            )}
            {access.state === "sign-in" && <Link href="/login" className={styles.signIn}
              prefetch={false} target="_blank" rel="noopener noreferrer">
              Sign in<span className="sr-only"> (opens in a new tab)</span>
            </Link>}
            <div className={styles.actions}>
              {mayCheckAccess && <button type="button" onClick={() => void checkAccess()}
                disabled={access.state === "checking"}>{access.state === "ready" ? "Refresh account access" : "Check account access"}</button>}
              <Link href="/settings" prefetch={false} target="_blank" rel="noopener noreferrer">
                Manage saved keys<span className="sr-only"> (opens in a new tab)</span>
              </Link>
            </div>
            <ProviderModelPicker providers={pickerGroups(access, access.state === "ready" ? catalogCandidates : {})} selection={choice} onChange={choose}
              disabled={access.state !== "ready"} theme={scheme} />
          </>}
          {selected && !pending && <>
            {saved && <label className={styles.consent}>
              <input type="checkbox" checked={usingSaved} onChange={event => {
                if (keyInput.current) keyInput.current.value = "";
                setSingleUse(!event.currentTarget.checked);
                setConsent(false);
                setProblem("");
              }} />
              <span>Use my saved {providerName} key (fingerprint <code>{saved.fingerprint}</code>)</span>
            </label>}
            {!usingSaved && <label className={styles.field}>
              <span>{providerName} key for this request</span>
              <input type="password" ref={keyInput} autoComplete="off" spellCheck={false}
                autoCapitalize="none" maxLength={256} required aria-describedby={prefix + "-key-help"}
                onChange={() => setConsent(false)} />
              <small id={prefix + "-key-help"}>This field doesn’t save a key. After changing a saved key in Settings, refresh account access here.</small>
            </label>}
            <p>Aftercut can’t verify your billing plan. If you can’t confirm free access, don’t send this request. Failed attempts count too.</p>
            <label className={styles.consent}>
              <input type="checkbox" checked={consent} onChange={event => setConsent(event.currentTarget.checked)} />
              <span>Send my public topic, format and language to {providerName} once using {selected.model}. I’ve checked my account’s free allowance and the provider’s data terms.</span>
            </label>
          </>}
          {(selected || pending) && <div className={styles.actions}>
            <button type="submit" className="studio-primary" disabled={pending || !consent}>Generate with {providerName}</button>
            {pending && <button type="button" onClick={stopWaiting}>Stop waiting</button>}
          </div>}
        </section>
        <p className={problem ? styles.problem : "sr-only"} role="alert">{problem}</p>
      </form>

      {result && <div className={styles.panel}>
        <h2 tabIndex={-1} ref={outcomeHeading}>Review the generated kit</h2>
        <InferenceIdentity hostId={result.generation.provider} rawModelId={result.generation.model} theme={scheme} />
        <p>Check every factual claim before approving.</p>
        <AccountQuickReview key={result.kit.id} kit={result.kit} />
      </div>}
    </div>
  );
}
