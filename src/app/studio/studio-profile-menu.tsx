"use client";

import Link from "next/link";
import { useEffect, useId, useRef, useState } from "react";
import styles from "./studio-workspace.module.css";

const settingsPath = "M3 6h14M3 10h14M3 14h14M7 4v4m6 0v4m-4 0v4";
const helpPath = "M4 4.5h5.5l1 2H16v9H4zm3.5 5h5m-5 3h5";
const signInPath = "M11.5 4.5H16v11h-4.5m-8-5.5h8m-3-3 3 3-3 3";
const signOutPath = "M8.5 4.5H4v11h4.5m-1-5.5h9m-3-3 3 3-3 3";

function MenuIcon({ path }: { path: string }) {
  return <svg aria-hidden="true" width="18" height="18" viewBox="0 0 20 20" fill="none"
    stroke="currentColor" strokeWidth="1.45" strokeLinecap="round" strokeLinejoin="round"><path d={path} /></svg>;
}

export function StudioProfileMenu({ currentSettings, onSignOutConfirmed }: {
  currentSettings: boolean;
  onSignOutConfirmed: (() => void) | undefined;
}) {
  const id = useId();
  const root = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const [open, setOpen] = useState(false);
  const [account, setAccount] = useState(false);
  const [checking, setChecking] = useState(false);

  useEffect(() => {
    if (!open) return;
    const controller = new AbortController();
    async function checkSession() {
      try {
        const response = await fetch("/auth/session-status", {
          cache: "no-store", mode: "same-origin", credentials: "same-origin", redirect: "error", signal: controller.signal,
        });
        const state: unknown = response.ok ? await response.json() : null;
        if (!controller.signal.aborted) {
          setAccount(Boolean(state && typeof state === "object" && "signedIn" in state && state.signedIn === true));
        }
      } catch {
        if (!controller.signal.aborted) setAccount(false);
      } finally {
        if (!controller.signal.aborted) setChecking(false);
      }
    }
    function dismiss(event: PointerEvent) {
      if (event.target instanceof Node && !root.current?.contains(event.target)) setOpen(false);
    }
    document.addEventListener("pointerdown", dismiss);
    void checkSession();
    return () => {
      controller.abort();
      document.removeEventListener("pointerdown", dismiss);
    };
  }, [open]);

  const name = account ? "Aftercut account" : "Guest Studio";
  const action = `${styles.navigationLink} ${styles.profileAction}`;

  return (
    <div ref={root} className={styles.profileDisclosure}
      onBlur={event => {
        if (event.relatedTarget instanceof Node && !event.currentTarget.contains(event.relatedTarget)) setOpen(false);
      }}
      onKeyDown={event => {
        if (!open || event.key !== "Escape") return;
        event.preventDefault();
        event.stopPropagation();
        setOpen(false);
        trigger.current?.focus();
      }}>
      <button ref={trigger} type="button" className={styles.guestFoot}
        aria-label={name + " menu"} title={name} aria-expanded={open} aria-controls={id}
        onClick={() => {
          if (!open) setChecking(true);
          setOpen(!open);
        }}>
        <span aria-hidden="true" className={styles.guestMark}>
          <svg viewBox="0 0 20 20" width="17" height="17" focusable="false" fill="none"
            stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round">
            <path d="M7 4H4v3m9-3h3v3m0 6v3h-3m-6 0H4v-3" />
            <circle cx="10" cy="10" r="3.25" />
            <circle className={styles.guestMarkGlint} cx="10.9" cy="9.1" r=".85" stroke="none" />
          </svg>
        </span>
        <span className={styles.guestLabel}>
          <span>{name}</span>
          <span className={styles.guestFootNote}>{account ? "Signed in" : "Browser drafts"}</span>
        </span>
      </button>
      <div className={styles.profilePanel} id={id} hidden={!open}>
        <Link className={action} href="/settings" prefetch={false} aria-current={currentSettings ? "page" : undefined}
          target={currentSettings ? undefined : "_blank"} rel={currentSettings ? undefined : "noopener noreferrer"}
          onClick={() => { setOpen(false); trigger.current?.focus(); }}>
          <MenuIcon path={settingsPath} /> Settings{!currentSettings && <span className="sr-only"> (opens in a new tab)</span>}
        </Link>
        <Link className={action} href="/docs" prefetch={false} target="_blank" rel="noopener noreferrer"
          onClick={() => { setOpen(false); trigger.current?.focus(); }}>
          <MenuIcon path={helpPath} /> Help and docs<span className="sr-only"> (opens in a new tab)</span>
        </Link>
        {checking ? (
          <span className={action} role="status">Checking sign-in…</span>
        ) : account ? (
          <form method="post" action="/auth/signout" onSubmit={event => {
            if (!window.confirm("Sign out of this browser? Unsaved changes on this page may be lost.")) event.preventDefault();
            else onSignOutConfirmed?.();
          }}>
            <button type="submit" className={action}><MenuIcon path={signOutPath} /> Sign out</button>
          </form>
        ) : (
          <Link className={action} href="/login" prefetch={false} target="_blank" rel="noopener noreferrer"
            onClick={() => { setOpen(false); trigger.current?.focus(); }}>
            <MenuIcon path={signInPath} /> Sign in<span className="sr-only"> (opens in a new tab)</span>
          </Link>
        )}
      </div>
    </div>
  );
}
