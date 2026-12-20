"use client";

import Avatar from "@mui/material/Avatar";
import Image from "next/image";
import Link from "next/link";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { studioAccount, type StudioAccount } from "@/services/studio-account";
import styles from "./settings-page.module.css";

const initialNames = { firstName: "", lastName: "" };

async function requestAccount(signal: AbortSignal, settings?: {
  reveal?: boolean; change?: { firstName: string; lastName: string; revision: string };
}) {
  const response = await fetch("/api/studio/account", {
    method: settings?.change ? "PATCH" : "GET",
    cache: "no-store", credentials: "same-origin", mode: "same-origin", redirect: "error", signal,
    ...(settings?.change ? { headers: { "Content-Type": "application/json" }, body: JSON.stringify(settings.change) } :
      settings?.reveal ? { headers: { "X-Aftercut-Reveal-Email": "1" } } : {}),
  });
  return { status: response.status, account: response.ok ? studioAccount.safeParse(await response.json()).data : undefined };
}

export function StudioAccountPanel({ onDirty, onSaving }: {
  onDirty: (dirty: boolean) => void;
  onSaving: (saving: boolean) => void;
}) {
  const [account, setAccount] = useState<StudioAccount | null>(null);
  const [state, setState] = useState<"loading" | "guest" | "ready" | "unavailable">("loading");
  const [names, setNames] = useState(initialNames);
  const [email, setEmail] = useState<string | null>(null);
  const [saveFeedback, setSaveFeedback] = useState("");
  const [emailFeedback, setEmailFeedback] = useState<{ message: string; reload?: boolean } | null>(null);
  const [failedAvatar, setFailedAvatar] = useState<string | null>(null);
  const [busy, setBusy] = useState<"save" | "reveal" | null>(null);
  const [mustReload, setMustReload] = useState(false);
  const [refresh, setRefresh] = useState(0);
  const operation = useRef<AbortController | null>(null);
  const dirty = account !== null && (names.firstName !== account.firstName || names.lastName !== account.lastName);
  const avatarUrl = account?.avatarUrl && account.avatarUrl !== failedAvatar ? account.avatarUrl : null;

  useEffect(() => {
    onDirty(dirty);
    return () => onDirty(false);
  }, [dirty, onDirty]);
  useEffect(() => {
    const controller = new AbortController();
    void requestAccount(controller.signal).then(result => {
      if (controller.signal.aborted) return;
      if (result.account) {
        setAccount(result.account);
        setNames({ firstName: result.account.firstName, lastName: result.account.lastName });
        setState("ready");
      } else {
        setAccount(null);
        setState(result.status === 401 || result.status === 404 ? "guest" : "unavailable");
      }
    }).catch(() => { if (!controller.signal.aborted) setState("unavailable"); });
    return () => controller.abort();
  }, [refresh]);
  useEffect(() => () => operation.current?.abort(), []);

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!account || !dirty || mustReload || operation.current) return;
    const controller = new AbortController();
    operation.current = controller;
    setBusy("save");
    onSaving(true);
    setSaveFeedback("");
    try {
      const result = await requestAccount(controller.signal, { change: { ...names, revision: account.revision } });
      if (controller.signal.aborted) return;
      if (result.account) {
        setAccount(result.account);
        setNames({ firstName: result.account.firstName, lastName: result.account.lastName });
        setSaveFeedback("Profile name saved.");
        window.dispatchEvent(new Event("aftercut:studio-account-updated"));
      } else if (result.status === 401) {
        setAccount(null);
        setState("guest");
        setEmail(null);
      } else {
        if (result.status !== 400) setMustReload(true);
        setSaveFeedback(result.status === 400 ? "Enter a first and last name of up to 80 characters each." :
          result.status === 409 ? "Your account changed. Reload your profile before trying again." :
          "Couldn’t confirm the save. Reload your profile before trying again.");
      }
    } catch {
      if (!controller.signal.aborted) {
        setMustReload(true);
        setSaveFeedback("Couldn’t confirm the save. Reload your profile before trying again.");
      }
    } finally {
      if (!controller.signal.aborted) {
        operation.current = null;
        setBusy(null);
        onSaving(false);
      }
    }
  }

  async function reveal() {
    if (!account || operation.current) return;
    if (email) { setEmail(null); setEmailFeedback(null); return; }
    const controller = new AbortController();
    operation.current = controller;
    setBusy("reveal");
    setEmailFeedback(null);
    try {
      const result = await requestAccount(controller.signal, { reveal: true });
      if (controller.signal.aborted) return;
      if (result.account?.email && result.account.revision === account.revision) setEmail(result.account.email);
      else setEmailFeedback({ message: "Couldn’t show your email. Reload your profile before trying again.", reload: true });
    } catch {
      if (!controller.signal.aborted) setEmailFeedback({ message: "Couldn’t show your email. Try again." });
    } finally {
      if (!controller.signal.aborted) {
        operation.current = null;
        setBusy(null);
      }
    }
  }

  function reload() {
    setEmail(null);
    setSaveFeedback("");
    setEmailFeedback(null);
    setFailedAvatar(null);
    setMustReload(false);
    setAccount(null);
    setState("loading");
    setRefresh(id => id + 1);
  }

  if (state === "loading") return <p className={styles.status} role="status">Checking your account…</p>;
  if (state === "guest") return <section className={styles.notice} aria-labelledby="account-signin-title">
    <h2 id="account-signin-title">You’re using Guest Studio</h2>
    <p>Sign in to edit your profile. Browser drafts are separate from your account.</p>
    <Link href="/login" prefetch={false}>Sign in</Link>
  </section>;
  if (state === "unavailable" || !account) return <section className={styles.notice}>
    <p role="status">Couldn’t load your account.</p><button type="button" onClick={reload}>Try again</button>
  </section>;

  return (
    <section className={styles.account} aria-labelledby="profile-name-title">
      <div className={styles.identity}>
        <Avatar className={styles.avatar} aria-hidden="true">
          {avatarUrl && <Image src={avatarUrl} alt="" width={44} height={44} unoptimized
            referrerPolicy="no-referrer" crossOrigin="anonymous" onError={() => setFailedAvatar(avatarUrl)} />}
        </Avatar>
        <div className={styles.identityCopy}><h2 id="profile-name-title" dir="auto">{account.name ?? "Your profile"}</h2>
          <p>{avatarUrl ? "Profile photo from Google" : "Aftercut profile"}</p></div>
      </div>
      <form className={styles.nameFields} onSubmit={save}>
        {(["firstName", "lastName"] as const).map(field => (
          <div className={styles.accountRow} key={field}>
            <div className={styles.rowCopy}><label htmlFor={"studio-" + field}>
              {field === "firstName" ? "First name" : "Last name"}
            </label></div>
            <div className={styles.controls}><input id={"studio-" + field} value={names[field]}
              onChange={event => setNames({ ...names, [field]: event.target.value })}
              dir="auto" autoComplete={field === "firstName" ? "given-name" : "family-name"} required maxLength={160}
              disabled={busy === "save"} /></div>
          </div>
        ))}
        <div className={`${styles.controls} ${styles.nameActions}`}>
          <button type="submit" disabled={!dirty || mustReload || busy !== null}>
            {busy === "save" ? "Saving…" : "Save profile"}
          </button>
          <p className={styles.accountFeedback} role="status">{busy === "save" ? "Saving your profile name…" : saveFeedback}</p>
        </div>
        {mustReload && <div className={styles.accountRecovery}>
          {dirty && <p>Reloading discards your unsaved name changes.</p>}
          <button type="button" onClick={reload} disabled={busy !== null}>Reload profile</button>
        </div>}
      </form>
      <div className={styles.accountRow}>
        <div className={styles.rowCopy}><h3>Sign-in email</h3><p>Your sign-in email can’t be changed here.</p></div>
        <div className={styles.emailArea}>
          <div className={styles.emailControls}>
            <div className={styles.email} id="studio-signin-email-value">
              {email ? <input type="text" readOnly dir="auto" autoComplete="off" spellCheck={false}
                aria-label="Revealed sign-in email" value={email} />
                : <><span aria-hidden="true">{account.emailPreview}</span><span className="sr-only">Email hidden</span></>}
            </div>
            <button type="button" className={styles.emailReveal} onClick={() => void reveal()}
              aria-label={email ? "Hide email" : "Show email"} aria-controls="studio-signin-email-value"
              aria-expanded={email !== null} aria-disabled={busy !== null} aria-busy={busy === "reveal" || undefined}>
              <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6"
                strokeLinecap="round" strokeLinejoin="round">
                {email ? <path d="m3 3 18 18M10 10a3 3 0 0 0 4 4M9 5.5a11 11 0 0 1 12 6.5 11 11 0 0 1-3 3.8M6 6.7A13 13 0 0 0 3 12a10.3 10.3 0 0 0 12 6.5" />
                  : <><path d="M3 12s3.5-6.5 9-6.5 9 6.5 9 6.5-3.5 6.5-9 6.5S3 12 3 12Z" /><circle cx="12" cy="12" r="2.5" /></>}
              </svg>
              <span aria-hidden="true">{busy === "reveal" ? "Wait…" : email ? "Hide" : "Show"}</span>
            </button>
          </div>
          <p className={styles.accountFeedback} role="status">{busy === "reveal" ? "Showing your sign-in email…" : emailFeedback?.message}</p>
          {emailFeedback?.reload && !mustReload && <div className={styles.accountRecovery}>
            {dirty && <p>Reloading discards your unsaved name changes.</p>}
            <button type="button" onClick={reload} disabled={busy !== null}>Reload profile</button>
          </div>}
        </div>
      </div>
    </section>
  );
}
