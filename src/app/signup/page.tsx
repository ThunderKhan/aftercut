import type { Metadata } from "next";

import { AccessForm, StudioGoogleForm } from "@/app/_access/access-form";
import { AccessPage } from "@/app/_access/access-page";
import styles from "@/app/_access/access.module.css";
import { getPasswordAuth, getStudioGoogleAuth } from "@/server/auth/config";
import { getSignupConfig } from "@/server/auth/google-signup";
import { mfaDirectoryReady } from "@/server/auth/mfa-local";

export const dynamic = "force-dynamic";
export const metadata: Metadata = {
  title: "Create an account | Aftercut",
  description: "Create your Aftercut account or start a guest draft in Studio.",
  referrer: "same-origin",
  robots: { index: false, follow: false },
};

export default async function SignUpPage({ searchParams }: { searchParams: Promise<{ result?: string }> }) {
  const studioGoogle = getStudioGoogleAuth();
  const google = !studioGoogle && Boolean(getSignupConfig()) && await mfaDirectoryReady();
  const result = (await searchParams).result;

  return (
    <AccessPage mode="signup">
      {result === "failed" && (
        <p className={styles.notice} role="alert">
          We couldn’t create your account. Check your details or try signing in.
        </p>
      )}
      {studioGoogle && "publicPassword" in studioGoogle
        ? <AccessForm mode="signup" google password studioPassword />
        : studioGoogle ? <StudioGoogleForm publicSignup={"publicGoogle" in studioGoogle} /> : (
        <AccessForm mode="signup" google={google} password={Boolean(getPasswordAuth())} />
      )}
    </AccessPage>
  );
}
