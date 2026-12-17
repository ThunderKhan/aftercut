import type { Metadata } from "next";

import { StudioAppearanceScope } from "@/browser/studio-appearance";

import { StudioFrame } from "../studio/studio-frame";
import { AppearanceSettings } from "./appearance-settings";
import { ProviderSettings } from "./provider-settings";

import "../studio/new/studio-entry.css";
import "../studio/guest-studio.css";

export const metadata: Metadata = {
  title: "Settings | Aftercut",
  description: "Manage the provider keys used by your Aftercut account.",
  robots: { index: false, follow: false },
};

export default function SettingsPage() {
  return (
    <StudioAppearanceScope>
      <StudioFrame
        compact
        surface="settings"
        title="Settings"
        lead="Set up Studio in this browser and manage your provider keys. Choose a model when you generate."
        actionHref="/studio"
        actionLabel="Back to Studio"
      >
        <AppearanceSettings />
        <ProviderSettings />
      </StudioFrame>
    </StudioAppearanceScope>
  );
}
