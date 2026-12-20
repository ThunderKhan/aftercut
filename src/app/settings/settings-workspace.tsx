"use client";

import Link from "next/link";
import { useRef, useState } from "react";

import { useGuestDraftExit } from "@/browser/guest-draft-exit";
import { StudioAppearanceScope } from "@/browser/studio-appearance";
import { AppearanceSettings } from "./appearance-settings";
import { ProviderSettings } from "./provider-settings";
import { StudioAccountPanel } from "./studio-account-panel";
import styles from "./settings-page.module.css";

const sections = {
  account: {
    title: "Account", href: "/settings?section=account", description: "Manage your profile and view your sign-in email.",
    icon: "M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8Zm-7 8v-1a5 5 0 0 1 5-5h4a5 5 0 0 1 5 5v1",
  },
  settings: {
    title: "Settings", href: "/settings", description: "Manage your browser appearance and generation settings.",
    icon: "M3 4h18v13H3zm5 16h8m-4-3v3",
  },
} as const;

export type SettingsSection = keyof typeof sections;

function Icon({ path }: { path: string }) {
  return <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none"
    stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round"><path d={path} /></svg>;
}

export function SettingsWorkspace({ section, preview }: {
  section: SettingsSection;
  preview: "studio" | "owner" | "guest";
}) {
  const [dirty, setDirty] = useState(false);
  const [saving, setSaving] = useState(false);
  const heading = useRef<HTMLHeadingElement>(null);
  const draftExit = useGuestDraftExit({ dirty, heading, guardDocument: true,
    description: "Your display name changes haven’t been saved." });
  function leave(event: { preventDefault: () => void }, href: string) {
    if (saving) event.preventDefault();
    else draftExit.guardExit(event, href);
  }
  const current = sections[section];

  return (
    <StudioAppearanceScope palette="studio">
      <div className={styles.workspace}>
        <a className="sr-only" href="#settings-title">Skip to settings</a>
        <aside className={styles.rail}>
          <Link className={styles.back} href="/studio" prefetch={false} onNavigate={event => leave(event, "/studio")}>
            <Icon path="M20 12H5m6-6-6 6 6 6" /> Back to Studio
          </Link>
          <nav aria-label="Settings" className={styles.navigation}>
            {(Object.entries(sections) as [SettingsSection, (typeof sections)[SettingsSection]][]).map(([key, entry]) =>
              <Link key={key} href={entry.href} prefetch={false} aria-current={key === section ? "page" : undefined}
                onNavigate={event => { if (key !== section) leave(event, entry.href); }}>
                <Icon path={entry.icon} /><span>{entry.title}</span>
              </Link>
            )}
          </nav>
        </aside>
        <main className={styles.content} aria-labelledby="settings-title">
          <header className={styles.intro}>
            <h1 id="settings-title" tabIndex={-1} ref={heading}>{current.title}</h1>
            <p>{current.description}</p>
          </header>
          {section === "settings" && <>
            <AppearanceSettings />
            <div className={styles.providerRow}>
              {preview !== "studio" ? <ProviderSettings /> :
                <section className={styles.notice} aria-labelledby="provider-status-title">
                  <h2 id="provider-status-title">Provider keys</h2>
                  <p>Generation isn’t configured for this Studio. Signing in does not enable model connections or key storage.
                    You can still draft, edit and save releases in this browser.</p>
                </section>}
            </div>
          </>}
          {section === "account" && (preview === "owner" ?
            <section className={styles.notice} aria-labelledby="owner-profile-title">
              <h2 id="owner-profile-title">Owner profile</h2>
              <p>Use the existing owner profile to view or edit your name.</p>
              <Link href="/profile" prefetch={false}>Open owner profile</Link>
            </section> :
            <StudioAccountPanel onDirty={setDirty} onSaving={setSaving} />)}
          {draftExit.prompt}
        </main>
      </div>
    </StudioAppearanceScope>
  );
}
