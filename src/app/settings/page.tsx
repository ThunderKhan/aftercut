import type { Metadata } from "next";

import { getPreviewAuth, getStudioGoogleAuth } from "@/server/auth/config";
import { ordinaryByokConfigured } from "@/server/credentials/studio-byok-runtime";
import { SettingsWorkspace, type SettingsSection } from "./settings-workspace";

import "../studio/new/studio-entry.css";
import "../studio/guest-studio.css";
import "../studio/studio-palette.css";

export const metadata: Metadata = {
  title: "Settings | Aftercut",
  description: "Manage your Aftercut appearance, account and provider access.",
  robots: { index: false, follow: false },
};

export default async function SettingsPage({ searchParams }: { searchParams: Promise<{ section?: string | string[] }> }) {
  const { section } = await searchParams;
  const current: SettingsSection = section === "account" ? "account" : "settings";
  return <SettingsWorkspace key={current} section={current} ordinaryKeys={ordinaryByokConfigured()}
    preview={getStudioGoogleAuth() ? "studio" : getPreviewAuth() ? "owner" : "guest"} />;
}
