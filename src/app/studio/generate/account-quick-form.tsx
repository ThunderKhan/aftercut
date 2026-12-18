"use client";

import { useEffect, useId, useRef, useState, type FormEvent } from "react";
import Link from "next/link";

import { useModelAccess } from "@/app/settings/model-access";
import { ProviderKeyManager } from "@/app/settings/provider-settings";
import { useStudioScheme } from "@/browser/studio-appearance";
import { InferenceIdentity } from "@/components/inference-identity/InferenceIdentity";
import {
  ProviderModelPicker, type ProviderPickerSelection,
} from "@/components/inference-identity/ProviderModelPicker";
import {
  byokPublicInput, byokRequest, byokTopicLength, type ByokPublicInput,
} from "@/services/generation/byok-quick";
import { resolveProviderIdentity } from "@/services/identity/registry";
import { releaseResult, type ReleaseResult } from "@/services/release-contract";

import { StudioFrame } from "../studio-frame";
import { AccountQuickReview } from "./account-quick-review";
import briefCanvas from "./account-brief-canvas.module.css";
import styles from "./account-quick.module.css";

export function AccountQuickForm({ mayCheckAccess }: { mayCheckAccess: boolean }) {
  const scheme = useStudioScheme();
  const prefix = useId();
  const models = useModelAccess(mayCheckAccess);
  const { access, vault } = models;
  const [showSettings, setShowSettings] = useState(false);
  const settings = useRef<HTMLDialogElement>(null);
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
      settings.current?.close();
      if (active) setProblem("The request was interrupted. Check your account before trying again.");
    }
    window.addEventListener("pagehide", leave);
    return () => {
      window.removeEventListener("pagehide", leave);
      operation.current?.abort();
    };
  }, []);
  useEffect(() => { if (result) outcomeHeading.current?.focus(); }, [result]);

  function choose(next: ProviderPickerSelection | null) {
    if (keyInput.current) keyInput.current.value = "";
    setConsent(false);
    setSingleUse(false);
    setProblem("");
    setChoice(next);
  }

  function checkAccess() {
    if (operation.current || result) return;
    choose(null);
    void models.checkAccess();
  }

  function resetSelection() {
    choose(null);
    models.reset();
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
        models.reset(true);
      } else {
        resetSelection();
        setProblem(parsedResult.success && !parsedResult.data.ok ? parsedResult.data.message :
          "No valid provider result was received. Check the request allowance before trying again.");
      }
    } catch {
      if (!controller.signal.aborted) {
        resetSelection();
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
    setProblem("Stopped waiting here. The provider may already have received the request; it won’t be repeated automatically.");
  }

  // A receipt identifies one sent brief. Keep it attached while the returned
  // copy is edited. A new brief opens separately and never replaces this kit.
  return (
    <StudioFrame compact surface="generate" title={result ? topic : "Generate a release kit"}
      lead={result ? "This kit stays in this tab. Check the copy before exporting." :
        "Prepare the release details, then choose a configured provider for this request."}
      headingRef={outcomeHeading} actionHref="/studio/projects" actionLabel="Projects">
      <div className={styles.layout}>
        <dialog ref={settings} className={styles.settings} aria-labelledby={prefix + "-settings"}
          onClose={() => setShowSettings(false)}>
          <div className={styles.settingHeader}>
            <h2 id={prefix + "-settings"}>Settings</h2>
            <button className="guest-quiet" type="button" onClick={() => settings.current?.close()}>Back to release</button>
          </div>
          {showSettings && <ProviderKeyManager models={models} checkAccess={checkAccess} onKeysChanging={resetSelection} inStudio />}
        </dialog>
        {!result && (
          <form className={`${styles.panel} ${briefCanvas.canvas}`} method="post" onSubmit={event => void submit(event)}
            aria-labelledby={prefix + "-draft"}>
            <div className={`${styles.brief} ${briefCanvas.brief}`}>
              <h2 id={prefix + "-draft"}>Release brief</h2>
              <p>This draft stays in this tab. Save a copy of any words you want to keep.</p>
              <div className={`${styles.field} ${briefCanvas.topic}`}>
                <label htmlFor={prefix + "-topic"}>Public topic</label>
                <input id={prefix + "-topic"} value={topic} onChange={event => { setTopic(event.currentTarget.value); setConsent(false); }} required maxLength={byokTopicLength}
                  autoComplete="off" disabled={pending} aria-describedby={prefix + "-topic-help"} />
                <small id={prefix + "-topic-help"}>Use a public topic only. Leave out URLs, keys and private notes.</small>
              </div>
              <div className={`${styles.options} ${briefCanvas.options}`}>
                <label className={styles.field}>
                  <span>Release format</span>
                  <select value={type} onChange={event => { setType(event.currentTarget.value); setConsent(false); }} disabled={pending}>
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
                  }} disabled={pending}>
                    <option value="en">English</option><option value="hi">Hindi</option>
                  </select>
                </label>
              </div>
              <div className={briefCanvas.manualPath}>
                <p>Prefer to write your own copy?</p>
                <Link className="guest-text-link" href="/studio" target="_blank" rel="noopener noreferrer" prefetch={false}>
                  Start a separate browser draft<span className="sr-only"> (opens in a new tab)</span>
                </Link>
              </div>
            </div>
            <section className={`${styles.provider} ${briefCanvas.provider}`} aria-labelledby={prefix + "-provider"}>
              <h3 id={prefix + "-provider"}>Generate five titles & copy</h3>
              <p role="status" className={styles.status}>{pending ? "Waiting for " + providerName + " to respond…" : models.message}</p>
              {!pending && <>
                {access.state === "closed" && (
                  <a href="https://github.com/ThunderKhan/aftercut/blob/main/docs/BYOK-OWNER-PREVIEW.MD" target="_blank" rel="noopener noreferrer">
                    Owner setup for Linux or WSL (opens in a new tab)
                  </a>
                )}
                {access.state === "sign-in" && <Link href="/login" className="guest-text-link"
                  prefetch={false} target="_blank" rel="noopener noreferrer">
                  Sign in<span className="sr-only"> (opens in a new tab)</span>
                </Link>}
                {mayCheckAccess && access.state === "unchecked" &&
                  <p>This check uses eligible saved keys to refresh provider catalogs. No release copy is sent.</p>}
                <div className={styles.actions}>
                  {mayCheckAccess && <button type="button" className="guest-quiet" onClick={checkAccess}
                    disabled={access.state === "checking"}>{access.state === "ready" ? "Refresh access" : "Check account access"}</button>}
                  <button type="button" className="guest-quiet" aria-haspopup="dialog" onClick={() => {
                    if (keyInput.current) keyInput.current.value = "";
                    setConsent(false);
                    setShowSettings(true);
                    settings.current?.showModal();
                  }}>Provider settings</button>
                </div>
                {access.state === "ready" && <div className={styles.generateRow}>
                  <ProviderModelPicker providers={models.groups} selection={choice} onChange={choose} theme={scheme} />
                  <button type="submit" className="studio-primary" disabled={!selected || !consent}>Generate</button>
                </div>}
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
              {pending && <button className="guest-quiet" type="button" onClick={stopWaiting}>Stop waiting</button>}
              <p className={problem ? styles.problem : "sr-only"} role="alert">{problem}</p>
            </section>
          </form>
        )}

        {result && <div className={styles.result}>
          <details>
            <summary>Submitted brief · {providerName} · {result.generation.model}</summary>
            <InferenceIdentity hostId={result.generation.provider} rawModelId={result.generation.model} theme={scheme} />
            <p dir="auto">{topic}</p>
            <p>{type || "No format"} · {language === "hi" ? "Hindi" : "English"}</p>
            <Link className="guest-text-link" href="/studio/generate" prefetch={false} target="_blank" rel="noopener noreferrer">
              Start a separate draft (opens in a new tab)
            </Link>
          </details>
          <AccountQuickReview key={result.kit.id} kit={result.kit} />
        </div>}
      </div>
    </StudioFrame>
  );
}
