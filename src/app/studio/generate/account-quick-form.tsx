"use client";

import { useEffect, useRef, useState } from "react";

import { useGuestDraftExit } from "@/browser/guest-draft-exit";
import Link from "next/link";

import { ProviderKeyManager } from "@/app/settings/provider-settings";
import { InferenceIdentity } from "@/components/inference-identity/InferenceIdentity";
import { ProviderModelPicker } from "@/components/inference-identity/ProviderModelPicker";
import { byokTopicLength } from "@/services/generation/byok-quick";

import { StudioFrame } from "../studio-frame";
import { AccountQuickReview } from "./account-quick-review";
import { useQuickGeneration } from "./use-quick-generation";
import briefCanvas from "./account-brief-canvas.module.css";
import styles from "./account-quick.module.css";

export function AccountQuickForm({ mayCheckAccess }: { mayCheckAccess: boolean }) {
  const {
    scheme, prefix, models, access, selected, providerName, saved, usingSaved, choice, topic, setTopic, type, setType,
    language, setLanguage, consent, setConsent, pending, problem, result, connectKeyInput, clearCredential, setSingleUse,
    setProblem, choose, checkAccess, resetSelection, submit, stopWaiting,
  } = useQuickGeneration(mayCheckAccess);
  const [showSettings, setShowSettings] = useState(false);
  const settings = useRef<HTMLDialogElement>(null);
  const outcomeHeading = useRef<HTMLHeadingElement>(null);
  const draftExit = useGuestDraftExit({
    heading: outcomeHeading,
    dirty: Boolean(topic.trim() || type || language !== "en" || result),
    description: "Your release brief or kit is only in this tab. Keep editing to copy or export it before opening Settings.",
  });

  useEffect(() => {
    function leave() { settings.current?.close(); }
    window.addEventListener("pagehide", leave);
    return () => window.removeEventListener("pagehide", leave);
  }, []);
  useEffect(() => { if (result) outcomeHeading.current?.focus(); }, [result]);

  // A receipt identifies one sent brief. Keep it attached while the returned
  // copy is edited. A new brief opens separately and never replaces this kit.
  return (
    <StudioFrame compact surface="generate" title={result ? topic : "Generate a release kit"}
      lead={result ? "This kit stays in this tab. Check the copy before exporting." :
        "Prepare the release details, then choose a configured provider for this request."}
      headingRef={outcomeHeading} actionHref="/studio/projects" actionLabel="Projects"
      onSettingsExit={(event, href) => {
        if (pending) event.preventDefault();
        else draftExit.guardExit(event, href);
      }}>
      {draftExit.prompt}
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
                    clearCredential();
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
                    clearCredential();
                    setSingleUse(!event.currentTarget.checked);
                    setConsent(false);
                    setProblem("");
                  }} />
                  <span>Use my saved {providerName} key (fingerprint <code>{saved.fingerprint}</code>)</span>
                </label>}
                {!usingSaved && <label className={styles.field}>
                  <span>{providerName} key for this request</span>
                  <input type="password" ref={connectKeyInput} autoComplete="off" spellCheck={false}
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
