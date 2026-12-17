"use client";

import { useEffect, useId, useRef, useState, type FormEvent, type ReactNode } from "react";
import Link from "next/link";

import {
  byokModel, byokProvider, byokPublicInput, byokRequest, byokStatus, byokTopicLength, type ByokPublicInput,
} from "@/services/generation/byok-quick";
import { releaseResult, type ReleaseResult } from "@/services/release-contract";

import { AccountQuickReview } from "./account-quick-review";
import styles from "./account-quick.module.css";

type Availability = "unchecked" | "checking" | "closed" | "sign-in" | "ready" | "spent";
const statusCopy: Record<Availability, string> = {
  unchecked: "Check the configured account before entering a key.",
  checking: "Checking account access…",
  closed: "Live generation isn’t configured here. You can still edit the release details above.",
  "sign-in": "Sign in to the authorized account and complete verification before connecting a key.",
  ready: "The local account is authorized. Enter your Groq key for one request.",
  spent: "The local allowance has been used, has expired, or is unavailable. You can keep editing.",
};

export function AccountQuickForm({ mayCheckAccess, identity }: { mayCheckAccess: boolean; identity: ReactNode }) {
  const prefix = useId();
  const [availability, setAvailability] = useState<Availability>(mayCheckAccess ? "unchecked" : "closed");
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

  // A backgrounded page may be restored without unmounting. Never restore
  // consent or a provider key from a previous visit, or resume its request.
  useEffect(() => {
    function leave() {
      const active = operation.current;
      operation.current = null;
      active?.abort();
      if (keyInput.current) keyInput.current.value = "";
      setConsent(false);
      setPending(false);
      setAvailability(mayCheckAccess ? "unchecked" : "closed");
      if (active) setProblem("The request was interrupted. Check your account before trying again.");
    }
    window.addEventListener("pagehide", leave);
    return () => {
      window.removeEventListener("pagehide", leave);
      operation.current?.abort();
    };
  }, [mayCheckAccess]);
  useEffect(() => { if (result) outcomeHeading.current?.focus(); }, [result]);

  async function checkAccess() {
    if (operation.current || availability === "checking" || pending || result) return;
    const controller = new AbortController();
    operation.current = controller;
    if (keyInput.current) keyInput.current.value = "";
    setConsent(false);
    setAvailability("checking");
    setProblem("");
    try {
      const response = await fetch("/api/generate", {
        method: "GET", credentials: "same-origin", cache: "no-store", redirect: "error", signal: controller.signal,
      });
      const status = byokStatus.safeParse(await response.json());
      if (!controller.signal.aborted) setAvailability(response.ok && status.success ? status.data.state : "closed");
    } catch {
      if (!controller.signal.aborted) setAvailability("closed");
    } finally {
      if (operation.current === controller) operation.current = null;
    }
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (operation.current || pending || result || availability !== "ready" || !consent) return;
    const input = byokPublicInput.safeParse({ topic, ...(type ? { type } : {}), language });
    const secretField = keyInput.current;
    if (!secretField) return;
    const parsed = input.success ? byokRequest.safeParse({
      schemaVersion: 1, consent, input: input.data, credential: secretField.value.trim(),
    }) : null;
    secretField.value = "";
    setConsent(false);
    if (!parsed) {
      setProblem("Enter a short topic without line breaks or angle brackets, then reenter your key.");
      return;
    }
    if (!parsed.success) {
      setProblem("Enter the Groq key for the configured account.");
      return;
    }

    const controller = new AbortController();
    operation.current = controller;
    setPending(true);
    setProblem("");
    try {
      const response = await fetch("/api/generate", {
        method: "POST",
        credentials: "same-origin",
        cache: "no-store",
        redirect: "error",
        signal: controller.signal,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(parsed.data),
      });
      const parsedResult = releaseResult.safeParse(await response.json());
      if (controller.signal.aborted) return;
      if (response.ok && parsedResult.success && parsedResult.data.ok &&
          parsedResult.data.generation.provider === byokProvider &&
          parsedResult.data.generation.model === byokModel && parsedResult.data.generation.mode === "quick") {
        setResult(parsedResult.data);
        setAvailability("spent");
      } else {
        setAvailability("unchecked");
        setProblem(parsedResult.success && !parsedResult.data.ok ? parsedResult.data.message :
          "No valid provider result was received. Check the request allowance before trying again.");
      }
    } catch {
      if (!controller.signal.aborted) {
        setAvailability("unchecked");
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
    setAvailability("unchecked");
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
          <input value={topic} onChange={event => setTopic(event.currentTarget.value)} required maxLength={byokTopicLength}
            autoComplete="off" disabled={fixedBrief} aria-describedby={prefix + "-topic-help"} />
          <small id={prefix + "-topic-help"}>Only share a topic you’re comfortable sending to Groq.</small>
        </label>
        <div className={styles.options}>
          <label className={styles.field}>
            <span>Release format</span>
            <select value={type} onChange={event => setType(event.currentTarget.value)} disabled={fixedBrief}>
              <option value="">No format</option>
              <option value="song">Song</option><option value="film">Film</option>
              <option value="music-video">Music video</option><option value="trailer">Trailer</option>
            </select>
          </label>
          <label className={styles.field}>
            <span>Output language</span>
            <select value={language} onChange={event => setLanguage(event.currentTarget.value === "hi" ? "hi" : "en")} disabled={fixedBrief}>
              <option value="en">English</option><option value="hi">Hindi</option>
            </select>
          </label>
        </div>
        <section className={styles.provider} aria-labelledby={prefix + "-provider"}>
          <h3 id={prefix + "-provider"}>Provider settings</h3>
          {identity}
          <p role="status" className={styles.status}>{result ? "These are the details sent to Groq. Edit and approve the returned copy below." :
            pending ? "Waiting for Groq to return a real response…" : statusCopy[availability]}</p>
          {result && <Link href="/studio/generate" prefetch={false} target="_blank" rel="noopener noreferrer">Start a separate draft (opens in a new tab)</Link>}
          {!result && availability === "closed" && (
            <a href="https://github.com/ThunderKhan/aftercut/blob/main/docs/BYOK-OWNER-PREVIEW.MD" target="_blank" rel="noopener noreferrer">
              Owner setup for Linux or WSL (opens in a new tab)
            </a>
          )}
          {availability === "sign-in" && <Link href="/login" prefetch={false} target="_blank" rel="noopener noreferrer">Sign in (opens in a new tab)</Link>}
          {!result && mayCheckAccess && !pending && availability !== "ready" && <button type="button" onClick={() => void checkAccess()}
            disabled={availability === "checking"}>Check account access</button>}
          {availability === "ready" && !pending && <>
            <p>One attempt per UTC day, including failures. Aftercut can’t verify billing. A paid provider plan could charge you, so continue only if you’ve confirmed free access.</p>
            <label className={styles.field}>
              <span>Groq key for this request</span>
              <input type="password" ref={keyInput} autoComplete="off" spellCheck={false}
                autoCapitalize="none" maxLength={194} required aria-describedby={prefix + "-key-help"} />
              <small id={prefix + "-key-help"}>Aftercut doesn’t save the key. Don’t paste it into the topic or any draft field.</small>
            </label>
            <label className={styles.consent}>
              <input type="checkbox" checked={consent} onChange={event => setConsent(event.currentTarget.checked)} />
              <span>Send my public topic, format and language to Groq once, using my own verified Free account. I’ve checked the account allowance and <a href="https://console.groq.com/docs/your-data" target="_blank" rel="noopener noreferrer">data terms<span className="sr-only"> (opens in a new tab)</span></a>.</span>
            </label>
          </>}
          {(availability === "ready" || pending) && <div className={styles.actions}>
            <button type="submit" className="studio-primary" disabled={pending || !consent}>Generate with Groq</button>
            {pending && <button type="button" onClick={stopWaiting}>Stop waiting</button>}
          </div>}
        </section>
        {problem && <p className={styles.problem} role="alert">{problem}</p>}
      </form>

      {result && <div className={styles.panel}>
        <h2 tabIndex={-1} ref={outcomeHeading}>Review the generated kit</h2>
        <p>Received from Groq · {result.generation.model}. Check every factual claim before approving.</p>
        <AccountQuickReview key={result.kit.id} kit={result.kit} />
      </div>}
    </div>
  );
}
