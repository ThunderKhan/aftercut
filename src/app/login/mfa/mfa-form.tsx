"use client";

import { useEffect, useId, useRef, useState, type FormEvent } from "react";
import Link from "next/link";

import { mfaPanel, totpCode, type MfaPanel } from "@/services/account-mfa";

import styles from "./mfa.module.css";

type Ready = Extract<MfaPanel, { intent: string }>;
type Setup = Extract<MfaPanel, { state: "setup" }>;
const notices = {
  invalid: "Enter the six digits shown in your authenticator.",
  stale: "This step expired or the account changed. Check account access again.",
  busy: "Another browser tab is finishing a step. Check account access again once it settles.",
  wait: "Wait for the next code, then try again.",
  unverified: "Aftercut couldn’t confirm verification. Check account access before trying another code.",
};

export function MfaForm({ maybeEnabled }: { maybeEnabled: boolean }) {
  const [panel, setPanel] = useState<MfaPanel | null>(maybeEnabled ? null : { schemaVersion: 1, state: "closed" });
  const [pending, setPending] = useState(false);
  const [note, setNote] = useState("");
  const op = useRef<AbortController | null>(null);
  const code = useRef<HTMLInputElement>(null);
  const prefix = useId();

  useEffect(() => {
    function clear() {
      op.current?.abort();
      op.current = null;
      if (code.current) code.current.value = "";
      setPending(false);
      setPanel(null);
      setNote("");
    }
    function hidden() { if (document.visibilityState === "hidden") clear(); }
    window.addEventListener("pagehide", clear);
    document.addEventListener("visibilitychange", hidden);
    return () => {
      op.current?.abort();
      window.removeEventListener("pagehide", clear);
      document.removeEventListener("visibilitychange", hidden);
    };
  }, []);

  useEffect(() => {
    if (!panel || !("expiresAt" in panel)) return;
    const timer = window.setTimeout(() => {
      setPanel(null);
      setNote("This setup or verification step expired. Check account access again.");
    }, Math.max(0, panel.expiresAt - Date.now()));
    return () => window.clearTimeout(timer);
  }, [panel]);

  async function send(action?: { action: "enroll"; intent: string } | { action: "verify"; intent: string; code: string }) {
    if (op.current) return;
    const controller = new AbortController();
    op.current = controller;
    setPending(true);
    setNote("");
    // Only the intent survives a verify click, not the once-displayed key.
    setPanel(current => !action ? null :
      action.action === "verify" && current?.state === "setup"
        ? { schemaVersion: 1, state: "pending", intent: current.intent, expiresAt: current.expiresAt }
        : current);
    try {
      const response = await fetch("/auth/mfa", {
        method: action ? "POST" : "GET",
        credentials: "same-origin",
        cache: "no-store",
        referrerPolicy: "strict-origin",
        redirect: "error",
        signal: controller.signal,
        ...(action ? { headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ schemaVersion: 1, ...action }) } : {}),
      });
      const parsed = mfaPanel.safeParse(await response.json());
      if (controller.signal.aborted) return;
      if (!parsed.success) {
        setPanel(null);
        setNote("Account verification is unavailable. Check account access again.");
      } else if (parsed.data.state === "error" && parsed.data.code === "wait") {
        setNote(action ? notices.wait : "Wait a moment, then check again.");
      } else {
        setPanel(parsed.data);
      }
    } catch {
      if (!controller.signal.aborted) {
        setPanel(null);
        setNote("Couldn’t confirm what happened. Check account access before repeating the step.");
      }
    } finally {
      if (op.current === controller) {
        op.current = null;
        setPending(false);
      }
    }
  }

  function verify(event: FormEvent<HTMLFormElement>, ready: Ready) {
    event.preventDefault();
    const input = code.current;
    if (!input || op.current) return;
    const value = totpCode.safeParse(input.value.trim());
    input.value = "";
    if (!value.success) {
      setNote(notices.invalid);
      return;
    }
    void send({ action: "verify", code: value.data, intent: ready.intent });
  }

  function dismissSetup() {
    if (op.current) return;
    setPanel(null);
    setNote("Setup key hidden. The authenticator isn’t verified. Check access again to continue if you added it.");
  }

  if (!maybeEnabled) return <p>Authenticator verification is turned off in this preview.</p>;
  return (
    <section className={styles.panel} aria-label="Authenticator">
      {panel?.state === "closed" && <p>Authenticator verification is unavailable on this runner.</p>}
      {panel?.state === "sign-in" && <p>Sign in to the authorized account before verifying.</p>}
      {panel?.state === "fresh-sign-in" && <p>Sign in again with Google to set up the first authenticator.</p>}
      {panel?.state === "unsupported" && <p>This preview can verify one enrolled app authenticator. It won’t change or remove existing factors.</p>}
      {panel?.state === "complete" && <p aria-live="polite">Account verified. <Link href="/studio/account" prefetch={false}>Open account projects</Link></p>}
      {panel?.state === "error" && <p role="alert">{notices[panel.code]}</p>}
      {panel?.state === "enroll" && <>
        <p>Set up an app authenticator for this account. You’ll enter its current code to complete setup.</p>
        <button type="button" disabled={pending} onClick={() => void send({ action: "enroll", intent: panel.intent })}>Set up authenticator</button>
      </>}
      {panel?.state === "pending" && <p>If you already added the setup key to your authenticator, enter its current code. Aftercut can’t show that setup key again.</p>}
      {panel?.state === "setup" && <SetupHelp setup={panel} />}
      {panel && (panel.state === "verify" || panel.state === "pending" || panel.state === "setup") &&
        <form method="post" onSubmit={event => verify(event, panel)}>
          <label htmlFor={prefix + "-code"}>Authenticator code</label>
          <input id={prefix + "-code"} type="password" ref={code} inputMode="numeric" autoComplete="off"
            pattern="[0-9]{6}" maxLength={6} required disabled={pending}
            onCopy={event => event.preventDefault()} onCut={event => event.preventDefault()} />
          <button type="submit" disabled={pending}>Verify account</button>
          {panel.state === "setup" && <button type="button" disabled={pending} onClick={dismissSetup}>Hide setup key</button>}
        </form>}
      {pending && <p role="status">Contacting account verification…</p>}
      {note && <p role="status">{note}</p>}
      {!pending && panel?.state !== "setup" && panel?.state !== "complete" &&
        <button type="button" onClick={() => void send()}>Check account access</button>}
    </section>
  );
}

function SetupHelp({ setup }: { setup: Setup }) {
  return <div className={styles.setup}>
    <p>In your app, choose to enter a time-based setup key manually. Name it Aftercut.</p>
    <code onCopy={event => event.preventDefault()} onCut={event => event.preventDefault()}>{setup.setupKey}</code>
    <p>Keep this key private. It won’t be shown again after you leave this view.</p>
  </div>;
}
