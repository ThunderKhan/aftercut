"use client";

import Avatar from "@mui/material/Avatar";
import Link from "next/link";
import { useEffect, useRef, useState, type FormEvent } from "react";

import { useGuestDraftExit } from "@/browser/guest-draft-exit";
import { StudioAppearanceScope } from "@/browser/studio-appearance";
import { StudioRecentDrafts } from "@/browser/studio-recent-drafts";

import { StudioFrame } from "../studio/studio-frame";
import styles from "./profile.module.css";

type Profile = { firstName: string; lastName: string; session: string; revision: string | null };
type State = "loading" | "verify" | "error" | "edit" | "saving" | "saved" | "invalid" | "conflict";

export function ProfileForm({ blocked }: { blocked: string | null }) {
  const [profile, setProfile] = useState<Profile | null>(null);
  const [state, setState] = useState<State>("loading");
  const [savedName, setSavedName] = useState<Pick<Profile, "firstName" | "lastName"> | null>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const draftExit = useGuestDraftExit({
    dirty: Boolean(profile && savedName && (profile.firstName !== savedName.firstName || profile.lastName !== savedName.lastName)),
    heading,
    description: "The name changes on this page haven’t been saved.",
    guardDocument: true,
  });

  function guardNavigation(event: { preventDefault: () => void }, href: string) {
    if (state === "saving") event.preventDefault();
    else draftExit.guardExit(event, href);
  }

  useEffect(() => {
    if (blocked) return;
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
          setSavedName({ firstName: data.firstName, lastName: data.lastName });
          setState("edit");
        }
      } catch {
        if (!controller.signal.aborted) setState("error");
      }
    }
    void load();
    return () => controller.abort();
  }, [blocked]);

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
      const updated: Profile = await response.json();
      setProfile(updated);
      setSavedName({ firstName: updated.firstName, lastName: updated.lastName });
      setState("saved");
    } catch {
      setState("error");
    }
  }

  return (
    <StudioAppearanceScope palette="studio">
      <StudioFrame surface="profile" title="Your profile" headingRef={heading} contentClassName={styles.lane}
        recentDrafts={<StudioRecentDrafts />} onProjectExit={guardNavigation} onSignOutConfirmed={draftExit.allowExit}
        afterIntro={<Link href="/studio" prefetch={false} className={styles.back}
          onNavigate={event => guardNavigation(event, "/studio")}>
          <span aria-hidden="true">←</span> Back to Studio
        </Link>}>
        {draftExit.prompt}
        <section className={styles.identity} aria-labelledby="profile-photo-title">
          <Avatar className={styles.avatar} aria-hidden="true" component="span" variant="circular" />
          <div>
            <h2 id="profile-photo-title">Profile photo</h2>
            <p>Photo editing isn’t available yet.</p>
          </div>
        </section>
        <section className={styles.details} aria-labelledby="profile-name-title">
          <h2 id="profile-name-title">Display name</h2>
          {blocked ? <p>{blocked}</p> : state === "loading" ? <p role="status">Checking profile access…</p> :
            state === "verify" ? <>
              <p role="status">Sign in with the approved account and verify your authenticator before editing your name.</p>
              <Link href="/login/mfa" className="studio-primary" prefetch={false}
                onNavigate={event => guardNavigation(event, "/login/mfa")}>Verify with authenticator</Link>
            </> : <>
              {profile && (
                <form method="post" onSubmit={save} className={styles.nameForm}>
                  <div className={styles.fields}>
                    {(["firstName", "lastName"] as const).map(field => (
                      <label key={field} className={styles.field}>{field === "firstName" ? "First name" : "Last name"}
                        <input autoComplete={field === "firstName" ? "given-name" : "family-name"} required maxLength={160}
                          value={profile[field]} disabled={state === "saving"} dir="auto"
                          onChange={event => {
                            setProfile({ ...profile, [field]: event.target.value });
                            if (state !== "conflict" && state !== "error") setState("edit");
                          }} />
                      </label>
                    ))}
                  </div>
                  <button className="studio-primary" type="submit" disabled={["saving", "conflict", "error"].includes(state)}>
                    {state === "saving" ? "Saving…" : "Save profile"}
                  </button>
                </form>
              )}
              <div role="status">
                {state === "invalid" && <p>Use 1 to 80 characters for each name, without control characters.</p>}
                {state === "saved" && <p>Profile saved. <Link href="/studio" prefetch={false} className={styles.textLink}>Open Studio</Link></p>}
                {state === "conflict" && <p>The account or saved profile changed. Reload before editing again.</p>}
                {state === "error" && <p>We couldn’t confirm the saved profile. Reload to check it before trying again.</p>}
              </div>
              {(state === "conflict" || state === "error") && (
                <button type="button" className="guest-quiet" onClick={() => window.location.reload()}>Reload profile</button>
              )}
            </>}
          {(blocked || state === "verify") && (
            <Link href="/login" className={styles.textLink} prefetch={false}
              onNavigate={event => guardNavigation(event, "/login")}>Log in</Link>
          )}
        </section>
      </StudioFrame>
    </StudioAppearanceScope>
  );
}
