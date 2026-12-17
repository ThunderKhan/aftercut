"use client";

import Link from "next/link";
import { useEffect, useState, type FormEvent } from "react";
import styles from "../signup/signup.module.css";

type Profile = { firstName: string; lastName: string; session: string; revision: string | null };
type State = "loading" | "verify" | "error" | "edit" | "saving" | "saved" | "invalid" | "conflict";

export function ProfileForm() {
  const [profile, setProfile] = useState<Profile | null>(null);
  const [state, setState] = useState<State>("loading");

  useEffect(() => {
    const controller = new AbortController();
    async function load() {
      try {
        const response = await fetch("/api/profile", { cache: "no-store", redirect: "error", signal: controller.signal });
        if (!response.ok) {
          setState(response.status === 401 ? "verify" : "error");
          return;
        }
        const data: Profile = await response.json();
        if (!controller.signal.aborted) {
          setProfile(data);
          setState("edit");
        }
      } catch {
        if (!controller.signal.aborted) setState("error");
      }
    }
    void load();
    return () => controller.abort();
  }, []);

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!profile || state === "saving") return;
    setState("saving");
    try {
      const { firstName, lastName, revision, session } = profile;
      const response = await fetch("/api/profile", {
        method: "POST", cache: "no-store", redirect: "error", referrerPolicy: "strict-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ firstName, lastName, expectedRevision: revision, session }),
      });
      if (!response.ok) {
        setState(response.status === 400 ? "invalid" : response.status === 409 ? "conflict" :
          response.status === 401 ? "verify" : "error");
        return;
      }
      setProfile(await response.json());
      setState("saved");
    } catch {
      setState("error");
    }
  }

  if (state === "loading") return <p role="status">Checking profile access…</p>;
  if (state === "verify") return <>
    <p role="status">Sign in with the approved Google account and verify your authenticator before editing your name.</p>
    <Link href="/login/mfa" className={styles.primary} prefetch={false}>Verify with authenticator</Link>
    <Link href="/login" className={styles.link} prefetch={false}>Sign in again</Link>
  </>;

  return <>
    {profile && (
      <form method="post" onSubmit={save} className={styles.names}>
        <p>Check how your name should appear on your profile.</p>
        {(["firstName", "lastName"] as const).map(field => (
          <label key={field}>{field === "firstName" ? "First name" : "Last name"}
            <input autoComplete={field === "firstName" ? "given-name" : "family-name"} required maxLength={160}
              value={profile[field]} disabled={state === "saving"}
              onChange={event => {
                setProfile({ ...profile, [field]: event.target.value });
                if (state !== "conflict" && state !== "error") setState("edit");
              }} />
          </label>
        ))}
        <button className={styles.primary} type="submit" disabled={["saving", "conflict", "error"].includes(state)}>
          {state === "saving" ? "Saving…" : "Save profile"}
        </button>
      </form>
    )}
    <div role="status">
      {state === "invalid" && <p>Use 1 to 80 characters for each name, without control characters.</p>}
      {state === "saved" && <p>Profile saved. <Link href="/studio" prefetch={false} className={styles.link}>Open Studio</Link></p>}
      {state === "conflict" && <p>The account or saved profile changed. Reload before editing again.</p>}
      {state === "error" && <p>We couldn’t confirm the saved profile. Reload to check it before trying again.</p>}
      {(state === "conflict" || state === "error") && (
        <button type="button" className={styles.link} onClick={() => window.location.reload()}>Reload profile</button>
      )}
    </div>
  </>;
}
