import type { Metadata } from "next";
import Link from "next/link";

import { getSignupConfig } from "@/server/auth/google-signup";
import { getLocalMfaConfig } from "@/server/auth/mfa-local";

import { MfaForm } from "./mfa-form";
import "../login.css";

export const dynamic = "force-dynamic";
export const metadata: Metadata = {
  title: "Authenticator verification | Aftercut",
  robots: { index: false, follow: false },
  referrer: "same-origin",
};

export default function MfaPage() {
  return (
    <main className="account-entry" id="main">
      <h1>Verify your account</h1>
      <p>Use your authenticator app before opening account projects. Guest drafts stay in this browser.</p>
      <MfaForm maybeEnabled={getLocalMfaConfig() !== null} />
      {getSignupConfig() && <p><Link href="/profile" prefetch={false}>Return to your profile</Link></p>}
      <p><Link href="/login" prefetch={false}>Back to sign-in</Link></p>
    </main>
  );
}
