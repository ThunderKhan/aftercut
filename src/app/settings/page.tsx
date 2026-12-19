import type { Metadata } from "next";

import { StudioAppearanceScope } from "@/browser/studio-appearance";
import { StudioRecentDrafts } from "@/browser/studio-recent-drafts";

import { StudioFrame } from "../studio/studio-frame";
import { StudioProgressLink } from "../studio/studio-progress-link";
import { AppearanceSettings } from "./appearance-settings";
import { ProviderSettings } from "./provider-settings";

import "../studio/new/studio-entry.css";
import "../studio/guest-studio.css";
import "../studio/studio-palette.css";
import styles from "./settings-page.module.css";

export const metadata: Metadata = {
  title: "Settings | Aftercut",
  description: "Manage the provider keys used by your Aftercut account.",
  robots: { index: false, follow: false },
};

export default function SettingsPage() {
  return (
    <StudioAppearanceScope palette="studio">
      <StudioFrame
        surface="settings"
        title="Settings"
        contentClassName={styles.lane}
        recentDrafts={<StudioRecentDrafts />}
        beforeIntro={
          <StudioProgressLink className={styles.back} href="/studio" prefetch={false}>
            <svg aria-hidden="true" viewBox="0 0 16 16" width="16" height="16" fill="none"
              stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
              <path d="M13 8H3m0 0 4-4M3 8l4 4" />
            </svg>
            Back to Studio
          </StudioProgressLink>
        }
      >
        <AppearanceSettings />
        <ProviderSettings />
      </StudioFrame>
    </StudioAppearanceScope>
  );
}
