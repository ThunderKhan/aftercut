import type { Metadata } from "next";

import { StudioFrame } from "../studio/studio-frame";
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
    <StudioFrame
      compact
      hideSettings
      title="Settings"
      lead="Manage the provider keys for your account. Choose a model in Studio each time you generate."
      actionHref="/studio"
      actionLabel="Back to Studio"
    >
      <ProviderSettings />
    </StudioFrame>
  );
}
