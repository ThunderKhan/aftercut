import type { Metadata } from "next";

import { getSignupConfig } from "@/server/auth/google-signup";
import { getLocalMfaConfig, mfaDirectoryReady } from "@/server/auth/mfa-local";
import { ProfileForm } from "./profile-form";

import "../studio/new/studio-entry.css";
import "../studio/guest-studio.css";
import "../studio/studio-palette.css";

export const dynamic = "force-dynamic";
export const metadata: Metadata = {
  title: "Your profile | Aftercut",
  robots: { index: false, follow: false },
  referrer: "same-origin",
};

export default async function ProfilePage() {
  const configured = getSignupConfig();
  const ready = configured && getLocalMfaConfig() && await mfaDirectoryReady();
  const blocked = ready ? null : configured
    ? "The preview operator must verify the Supabase owner ID and enable authenticator access before you can save your name."
    : "Account profiles are unavailable in this preview.";
  return <ProfileForm blocked={blocked} />;
}
