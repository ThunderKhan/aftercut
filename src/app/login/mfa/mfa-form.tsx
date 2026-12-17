"use client";

import { useCallback, useEffect, useId, useLayoutEffect, useRef, useState, type FormEvent } from "react";
import Link from "next/link";

import { mfaPanel, totpCode, type MfaPanel } from "@/services/account-mfa";

import styles from "./mfa.module.css";

type Ready = Extract<MfaPanel, { intent: string }>;
type Setup = Extract<MfaPanel, { state: "setup" }>;
type Action = "check" | "enroll" | "verify";

const progress: Record<Action, string> = {
  check: "Checking account access…",
  enroll: "Preparing authenticator setup…",
  verify: "Verifying your authenticator code…",
};

const notices = {
  invalid: "Enter the six digits shown in your authenticator.",
  stale: "This step expired or the account changed. Check account access again.",
  busy: "Another browser tab is finishing a step. Check account access again once it settles.",
  wait: "Wait for the next code, then try again.",
  unverified: "Aftercut couldn’t confirm verification. Check account access before trying another code.",
};

function panelMessage(panel: MfaPanel | null) {
  if (!panel) return "";
  switch (panel.state) {
    case "closed": return "Authenticator verification is unavailable on this runner.";
    case "sign-in": return "Sign in to the authorized account before verifying.";
    case "fresh-sign-in": return "Sign in again with Google to set up the first authenticator.";
    case "unsupported": return "This preview can verify one enrolled app authenticator. It won’t change or remove existing factors.";
    case "complete": return "Account verified.";
    case "error": return notices[panel.code];
    case "enroll": return "You can set up an authenticator app on this account.";
    case "pending": return "If you already added the setup key, enter the current code. Aftercut can’t show the setup key again.";
    case "setup": return "The setup key is ready. Add it to your app, then enter the current code.";
    case "verify": return "Enter the current six-digit code from your authenticator.";
  }
}

export function MfaForm({ maybeEnabled }: { maybeEnabled: boolean }) {
  const [panel, setPanel] = useState<MfaPanel | null>(maybeEnabled ? null : { schemaVersion: 1, state: "closed" });
  const [pendingAction, setPendingAction] = useState<Action | null>(null);
  const [note, setNote] = useState("");
  const [codeInvalid, setCodeInvalid] = useState(false);
  const op = useRef<AbortController | null>(null);
  const code = useRef<HTMLInputElement>(null);
  const region = useRef<HTMLElement>(null);
  const stepHeading = useRef<HTMLHeadingElement>(null);
  const focusOrigin = useRef<Element | null>(null);
  const prefix = useId();
  const pending = pendingAction !== null;

  const preserveFocus = useCallback(() => {
    const current = document.activeElement;
    focusOrigin.current = current && region.current?.contains(current) ? current : null;
  }, []);

  useLayoutEffect(() => {
    const origin = focusOrigin.current;
    if (!origin) return;
    focusOrigin.current = null;
    const current = document.activeElement;
    if (document.visibilityState === "visible" && (current === origin || current === document.body)) {
      // Put the next tab stop back in the step, never move focus to the setup key.
      stepHeading.current?.focus();
    }
  }, [panel, pendingAction]);

  useEffect(() => {
    function clear() {
      op.current?.abort();
      op.current = null;
      if (code.current) code.current.value = "";
      focusOrigin.current = null;
      setPendingAction(null);
      setPanel(null);
      setNote("");
      setCodeInvalid(false);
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
      preserveFocus();
      setPanel(null);
      setCodeInvalid(false);
      setNote("This setup or verification step expired. Check account access again.");
    }, Math.max(0, panel.expiresAt - Date.now()));
    return () => window.clearTimeout(timer);
  }, [panel, preserveFocus]);

  async function send(action?: { action: "enroll"; intent: string } | { action: "verify"; intent: string; code: string }) {
    if (op.current) return;
    const controller = new AbortController();
    op.current = controller;
    preserveFocus();
    setPendingAction(action?.action ?? "check");
    setNote("");
    setCodeInvalid(false);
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
        setPendingAction(null);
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
      setCodeInvalid(true);
      setNote("");
      input.focus();
      return;
    }
    void send({ action: "verify", code: value.data, intent: ready.intent });
  }

  function dismissSetup() {
    if (op.current) return;
    preserveFocus();
    setPanel(null);
    setCodeInvalid(false);
    setNote("Setup key hidden. The authenticator isn’t verified. Check access again to continue if you added it.");
  }

  if (!maybeEnabled) return <p>Authenticator verification is turned off in this preview.</p>;
  return (
    <section className={styles.panel} ref={region} aria-labelledby={prefix + "-heading"}>
      <h2 id={prefix + "-heading"} ref={stepHeading} tabIndex={-1}>Authenticator</h2>
      <p className={styles.status} role="status" aria-atomic="true">
        {pendingAction ? progress[pendingAction] : note || panelMessage(panel)}
      </p>
      {panel?.state === "complete" && <Link href="/studio/account" prefetch={false}>Open account projects</Link>}
      {panel?.state === "enroll" && <>
        <p id={prefix + "-setup-warning"}>Before you start, open your authenticator on another device or beside this page.
          If you switch away from this page during setup, the one-time key is hidden and can’t be shown again.</p>
        <button type="button" disabled={pending} aria-describedby={prefix + "-setup-warning"}
          onClick={() => void send({ action: "enroll", intent: panel.intent })}>Set up authenticator</button>
      </>}
      {panel?.state === "setup" && <SetupHelp setup={panel} />}
      {panel && (panel.state === "verify" || panel.state === "pending" || panel.state === "setup") &&
        <form method="post" onSubmit={event => verify(event, panel)}>
          <label htmlFor={prefix + "-code"}>Authenticator code</label>
          <input id={prefix + "-code"} type="password" ref={code} inputMode="numeric" autoComplete="off"
            pattern="[0-9]{6}" maxLength={6} required disabled={pending}
            aria-invalid={codeInvalid || undefined} aria-describedby={codeInvalid ? prefix + "-code-issue" : undefined}
            onInvalid={() => setCodeInvalid(true)} onInput={() => setCodeInvalid(false)}
            onCopy={event => event.preventDefault()} onCut={event => event.preventDefault()} />
          {codeInvalid && <p id={prefix + "-code-issue"}>{notices.invalid}</p>}
          <button type="submit" disabled={pending}>Verify account</button>
          {panel.state === "setup" && <button type="button" disabled={pending} onClick={dismissSetup}>Hide setup key</button>}
        </form>}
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
