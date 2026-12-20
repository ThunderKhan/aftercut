"use client";

import Avatar from "@mui/material/Avatar";
import Link from "next/link";
import { useEffect, useId, useRef, useState, type ComponentProps } from "react";
import styles from "./studio-workspace.module.css";

const profilePath = "M13 7a3 3 0 1 1-6 0 3 3 0 0 1 6 0ZM4.5 16a5.5 5.5 0 0 1 11 0";
const settingsPath = "M3 6h14M3 10h14M3 14h14M7 4v4m6 0v4m-4 0v4";
const helpPath = "M4 4.5h5.5l1 2H16v9H4zm3.5 5h5m-5 3h5";
const signInPath = "M11.5 4.5H16v11h-4.5m-8-5.5h8m-3-3 3 3-3 3";
const signOutPath = "M8.5 4.5H4v11h4.5m-1-5.5h9m-3-3 3 3-3 3";

function MenuIcon({ path }: { path: string }) {
  return <svg aria-hidden="true" width="18" height="18" viewBox="0 0 20 20" fill="none"
    stroke="currentColor" strokeWidth="1.45" strokeLinecap="round" strokeLinejoin="round"><path d={path} /></svg>;
}

type UtilityNavigationEvent = Parameters<NonNullable<ComponentProps<typeof Link>["onNavigate"]>>[0];
type AccountAccess = "guest" | "legacy" | "studio";

function readAccountAccess(state: unknown): AccountAccess {
  if (!state || typeof state !== "object" || !("signedIn" in state) || state.signedIn !== true) return "guest";
  if (!("access" in state)) return "legacy";
  return state.access === "studio" ? "studio" : "guest";
}

export function StudioProfileMenu({ currentSettings, currentProfile, onUtilityNavigate, onSignOutConfirmed }: {
  currentSettings: boolean;
  currentProfile: boolean;
  onUtilityNavigate?: (event: UtilityNavigationEvent, href: "/settings" | "/profile") => void;
  onSignOutConfirmed: (() => void) | undefined;
}) {
  const id = useId();
  const root = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const [open, setOpen] = useState(false);
  const [access, setAccess] = useState<AccountAccess>("guest");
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
          setAccess(readAccountAccess(state));
        }
      } catch {
        if (!controller.signal.aborted) setAccess("guest");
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

  const account = access !== "guest";
  const name = account ? "Aftercut account" : "Guest Studio";
  const action = `${styles.navigationLink} ${styles.profileAction}`;

  function followUtility(event: UtilityNavigationEvent, href: "/settings" | "/profile", isCurrent: boolean) {
    // If the existing draft guard opens, Cancel returns to the visible avatar.
    trigger.current?.focus();
    setOpen(false);
    if (!isCurrent) onUtilityNavigate?.(event, href);
  }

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
          <Avatar component="span" variant="circular" />
        </span>
        <span className={styles.guestLabel}>
          <span>{name}</span>
          <span className={styles.guestFootNote}>{account ? "Signed in" : "Browser drafts"}</span>
        </span>
      </button>
      <div className={styles.profilePanel} id={id} hidden={!open}>
        <Link className={action} href="/settings" prefetch={false} aria-current={currentSettings ? "page" : undefined}
          onNavigate={event => followUtility(event, "/settings", currentSettings)}>
          <MenuIcon path={settingsPath} /> Settings
        </Link>
        {access === "legacy" && !checking && (
          <Link className={action} href="/profile" prefetch={false} aria-current={currentProfile ? "page" : undefined}
            onNavigate={event => followUtility(event, "/profile", currentProfile)}>
            <MenuIcon path={profilePath} /> Profile
          </Link>
        )}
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
