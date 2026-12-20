"use client";

import Avatar from "@mui/material/Avatar";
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
  const [feedback, setFeedback] = useState("");
  const [busy, setBusy] = useState<"save" | "reveal" | null>(null);
  const [mustReload, setMustReload] = useState(false);
  const [refresh, setRefresh] = useState(0);
  const operation = useRef<AbortController | null>(null);
  const dirty = account !== null && (names.firstName !== account.firstName || names.lastName !== account.lastName);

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
    setFeedback("");
    try {
      const result = await requestAccount(controller.signal, { change: { ...names, revision: account.revision } });
      if (controller.signal.aborted) return;
      if (result.account) {
        setAccount(result.account);
        setNames({ firstName: result.account.firstName, lastName: result.account.lastName });
        setFeedback("Profile name saved.");
        window.dispatchEvent(new Event("aftercut:studio-account-updated"));
      } else if (result.status === 401) {
        setAccount(null);
        setState("guest");
        setEmail(null);
      } else {
        if (result.status !== 400) setMustReload(true);
        setFeedback(result.status === 400 ? "Enter a first and last name of up to 80 characters each." :
          result.status === 409 ? "Your account changed. Reload your profile before trying again." :
          "Couldn’t confirm the save. Reload your profile before trying again.");
      }
    } catch {
      if (!controller.signal.aborted) {
        setMustReload(true);
        setFeedback("Couldn’t confirm the save. Reload your profile before trying again.");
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
    if (email) { setEmail(null); return; }
    if (!account || operation.current) return;
    const controller = new AbortController();
    operation.current = controller;
    setBusy("reveal");
    setFeedback("");
    try {
      const result = await requestAccount(controller.signal, { reveal: true });
      if (controller.signal.aborted) return;
      if (result.account?.email && result.account.revision === account.revision) setEmail(result.account.email);
      else setFeedback("Couldn’t show your email. Reload your profile before trying again.");
    } catch {
      if (!controller.signal.aborted) setFeedback("Couldn’t show your email. Try again.");
    } finally {
      if (!controller.signal.aborted) {
        operation.current = null;
        setBusy(null);
      }
    }
  }

  function reload() {
    setEmail(null);
    setFeedback("");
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
        <Avatar className={styles.avatar} alt="" aria-hidden="true" src={account.avatarUrl ?? undefined}
          slotProps={{ img: { referrerPolicy: "no-referrer", crossOrigin: "anonymous" } }} />
        <div><h2 id="profile-name-title">{account.name ?? "Your profile"}</h2>
          <p>{account.avatarUrl ? "Profile photo from Google" : "Aftercut profile"}</p></div>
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
        <div className={styles.controls}>
          <button type="submit" disabled={!dirty || mustReload || busy !== null}>
            {busy === "save" ? "Saving…" : "Save profile"}
          </button>
        </div>
      </form>
      <div className={styles.accountRow}>
        <div className={styles.rowCopy}><h3>Sign-in email</h3><p>Your sign-in email can’t be changed here.</p></div>
        <div className={styles.controls}>
          <span className={styles.email} dir="auto">{email ?? <><span aria-hidden="true">{account.emailPreview}</span><span className="sr-only">Email hidden</span></>}</span>
          <button type="button" onClick={() => void reveal()} disabled={busy !== null}>
            {email ? "Hide email" : busy === "reveal" ? "Showing…" : "Show email"}
          </button>
        </div>
      </div>
      {feedback && <div className={styles.feedback}><p role="status">{feedback}</p>
        {feedback.includes("Reload") && <button type="button" onClick={reload}>Reload profile</button>}</div>}
    </section>
  );
}
