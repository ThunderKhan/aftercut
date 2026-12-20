"use client";

import Avatar from "@mui/material/Avatar";
import Image from "next/image";
import Link from "next/link";
import {
  createContext, useCallback, useContext, useEffect, useId, useRef, useState, type ComponentProps, type ReactNode,
} from "react";
import { studioAccountHint, studioAvatarUrl } from "@/services/studio-account";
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
type ProfileHref = "/profile" | "/settings?section=account";
type UtilityHref = "/settings" | ProfileHref;
type Account = { access: AccountAccess; profile: boolean; name: string | null; avatarUrl: string | null };
const guestAccount: Account = { access: "guest", profile: false, name: null, avatarUrl: null };
const AccountContext = createContext<{ account: Account; checking: boolean; refresh: () => void }>({
  account: guestAccount, checking: false, refresh() {},
});

function readAccount(state: unknown): Account {
  if (!state || typeof state !== "object" || !("signedIn" in state) || state.signedIn !== true) return guestAccount;
  if (!("access" in state)) return { ...guestAccount, access: "legacy" };
  if (state.access !== "studio") return guestAccount;
  const presentation = "account" in state ? state.account : null;
  if (!presentation || typeof presentation !== "object") return { ...guestAccount, access: "studio" };
  if (!("name" in presentation) || !("avatarUrl" in presentation)) return { ...guestAccount, access: "studio" };
  const name = studioAccountHint.shape.name.safeParse(presentation.name).data ?? null;
  const avatarUrl = studioAvatarUrl.safeParse(presentation.avatarUrl).data ?? null;
  return { access: "studio", profile: true, name, avatarUrl };
}

// One request and presentation state for the desktop rail and mobile disclosure.
export function StudioAccountProvider({ children }: { children: ReactNode }) {
  const active = useRef<AbortController | null>(null);
  const [account, setAccount] = useState<Account>(guestAccount);
  const [checking, setChecking] = useState(true);
  const refresh = useCallback((replace = false) => {
    if (active.current && !replace) return;
    active.current?.abort();
    const controller = new AbortController();
    active.current = controller;
    setChecking(true);
    void (async () => {
      try {
        const response = await fetch("/auth/session-status", {
          cache: "no-store", mode: "same-origin", credentials: "same-origin", redirect: "error", signal: controller.signal,
        });
        const state: unknown = response.ok ? await response.json() : null;
        if (!controller.signal.aborted) setAccount(readAccount(state));
      } catch {
        if (!controller.signal.aborted) setAccount(guestAccount);
      } finally {
        if (active.current === controller) {
          active.current = null;
          if (!controller.signal.aborted) setChecking(false);
        }
      }
    })();
  }, []);

  useEffect(() => {
    let mounted = true;
    const onFocus = () => refresh();
    const onAccountUpdated = () => refresh(true);
    const onPageShow = (event: PageTransitionEvent) => { if (event.persisted) refresh(); };
    window.addEventListener("focus", onFocus);
    window.addEventListener("pageshow", onPageShow);
    window.addEventListener("aftercut:studio-account-updated", onAccountUpdated);
    queueMicrotask(() => { if (mounted) refresh(); });
    return () => {
      mounted = false;
      active.current?.abort();
      active.current = null;
      window.removeEventListener("focus", onFocus);
      window.removeEventListener("pageshow", onPageShow);
      window.removeEventListener("aftercut:studio-account-updated", onAccountUpdated);
    };
  }, [refresh]);

  return <AccountContext.Provider value={{ account, checking, refresh }}>{children}</AccountContext.Provider>;
}

/** Read the existing presentation session without another account request. */
export function useStudioAccountAccess() {
  const { account, checking } = useContext(AccountContext);
  return { access: account.access, checking };
}

export function StudioProfileMenu({ currentSettings, currentProfile, onUtilityNavigate, onSignOutConfirmed }: {
  currentSettings: boolean;
  currentProfile: boolean;
  onUtilityNavigate?: (event: UtilityNavigationEvent, href: UtilityHref) => void;
  onSignOutConfirmed: (() => void) | undefined;
}) {
  const id = useId();
  const root = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const [open, setOpen] = useState(false);
  const { account, checking, refresh } = useContext(AccountContext);
  const [failedAvatar, setFailedAvatar] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    function dismiss(event: PointerEvent) {
      if (event.target instanceof Node && !root.current?.contains(event.target)) setOpen(false);
    }
    document.addEventListener("pointerdown", dismiss);
    return () => document.removeEventListener("pointerdown", dismiss);
  }, [open]);

  const signedIn = account.access !== "guest";
  const name = account.name ?? (signedIn ? "Aftercut account" : "Guest Studio");
  const avatarUrl = account.avatarUrl && account.avatarUrl !== failedAvatar ? account.avatarUrl : null;
  const profileHref: ProfileHref | null = account.access === "legacy" ? "/profile"
    : account.profile ? "/settings?section=account" : null;
  const action = `${styles.navigationLink} ${styles.profileAction}`;

  function followUtility(event: UtilityNavigationEvent, href: UtilityHref, isCurrent: boolean) {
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
          if (!open) refresh();
          setOpen(!open);
        }}>
        <span aria-hidden="true" className={styles.guestMark}>
          <Avatar component="span" variant="circular">
            {avatarUrl && <Image src={avatarUrl} alt="" width={32} height={32} unoptimized
              referrerPolicy="no-referrer" crossOrigin="anonymous" onError={() => setFailedAvatar(avatarUrl)} />}
          </Avatar>
        </span>
        <span className={styles.guestLabel}>
          <span dir="auto">{name}</span>
          {!signedIn && <span className={styles.guestFootNote}>Browser drafts</span>}
        </span>
      </button>
      <div className={styles.profilePanel} id={id} hidden={!open}>
        <Link className={action} href="/settings" prefetch={false} aria-current={currentSettings ? "page" : undefined}
          onNavigate={event => followUtility(event, "/settings", currentSettings)}>
          <MenuIcon path={settingsPath} /> Settings
        </Link>
        {profileHref && !checking && (
          <Link className={action} href={profileHref} prefetch={false}
            aria-current={profileHref === "/profile" && currentProfile ? "page" : undefined}
            onNavigate={event => followUtility(event, profileHref, profileHref === "/profile" && currentProfile)}>
            <MenuIcon path={profilePath} /> Profile
          </Link>
        )}
        <Link className={action} href="/docs" prefetch={false} target="_blank" rel="noopener noreferrer"
          onClick={() => { setOpen(false); trigger.current?.focus(); }}>
          <MenuIcon path={helpPath} /> Help and docs<span className="sr-only"> (opens in a new tab)</span>
        </Link>
        {checking ? (
          <span className={action} role="status">Checking sign-in…</span>
        ) : signedIn ? (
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
