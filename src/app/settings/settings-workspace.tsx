"use client";

import Link from "next/link";
import { useRef, useState } from "react";

import { StudioFrame } from "@/app/studio/studio-frame";
import { useGuestDraftExit } from "@/browser/guest-draft-exit";
import { StudioAppearanceScope } from "@/browser/studio-appearance";
import { AppearanceSettings } from "./appearance-settings";
import { ProviderSettings } from "./provider-settings";
import { OrdinaryProviderKeys } from "./ordinary-provider-keys";
import { StudioAccountPanel } from "./studio-account-panel";
import styles from "./settings-page.module.css";

const sections = {
  account: {
    title: "Account", href: "/settings?section=account", description: "Manage your profile and view your sign-in email.",
    icon: "M10 9a3 3 0 1 0 0-6 3 3 0 0 0 0 6Zm-6 8v-1a4 4 0 0 1 4-4h4a4 4 0 0 1 4 4v1",
  },
  settings: {
    title: "Settings", href: "/settings", description: "Manage your browser appearance and generation settings.",
    icon: "M3 5h14M3 10h14M3 15h14M7 3v4m6 1v4m-6 1v4",
  },
} as const;

export type SettingsSection = keyof typeof sections;

export function SettingsWorkspace({ section, preview, ordinaryKeys = false }: {
  section: SettingsSection;
  preview: "studio" | "owner" | "guest";
  ordinaryKeys?: boolean;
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
      <StudioFrame surface="settings" title={current.title} lead={current.description} headingRef={heading}
        contentClassName={styles.content} onProjectExit={leave} navigation={{
          label: "Settings",
          items: [
            { href: "/studio", label: "Back to Studio", icon: "M16 10H4m5-5-5 5 5 5" },
            { href: sections.account.href, label: sections.account.title, icon: sections.account.icon, current: section === "account" },
            { href: sections.settings.href, label: sections.settings.title, icon: sections.settings.icon, current: section === "settings" },
          ],
        }}>
        {section === "settings" && <>
          <AppearanceSettings />
          <div className={styles.providerRow}>
            {preview !== "studio" ? <ProviderSettings /> : ordinaryKeys ? <OrdinaryProviderKeys /> :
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
      </StudioFrame>
    </StudioAppearanceScope>
  );
}
