import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { getSignupConfig } from "@/server/auth/google-signup";
import { mfaDirectoryReady } from "@/server/auth/mfa-local";
import { AuthShell } from "../_auth/AuthShell";
import { GoogleMark } from "../_auth/GoogleMark";
import styles from "../_auth/auth-shell.module.css";
import { AuthFormPreview } from "../_auth/AuthFormPreview";

export const dynamic = "force-dynamic";
export const metadata: Metadata = {
  title: "Create an account | Aftercut",
  description: "Create an Aftercut account with Google when registration is available.",
  referrer: "same-origin",
  robots: { index: false, follow: false },
};

export default async function SignUpPage({ searchParams }: { searchParams: Promise<{ result?: string }> }) {
  const enabled = Boolean(getSignupConfig()) && await mfaDirectoryReady();
  const failed = (await searchParams).result === "failed";
  return (
    <AuthShell labelledBy="signup-title">
      <Link href="/" className={styles.brand} prefetch={false}>
        <Image src="/landing-tempo/aftercut-icon.svg" alt="" width={32} height={32} />Aftercut
      </Link>
      <h1 id="signup-title">Create an Aftercut account</h1>
      {enabled && failed && <p role="alert">Google sign-up didn’t finish. Try again.</p>}
      <form className={styles.auth} action="/auth/signup" method="post">
        <button type="submit" className={`${styles.secondary} ${styles.googleButton}`} disabled={!enabled}
          aria-describedby={enabled ? undefined : "signup-google-state"}><GoogleMark />Continue with Google</button>
        {!enabled && <p id="signup-google-state" className={styles.srOnly}>Google sign-up is unavailable.</p>}
      </form>
      <AuthFormPreview intent="signup" />
      <p className={styles.existing}>Already have an account? <Link href="/login" prefetch={false}>Log in</Link></p>
    </AuthShell>
  );
}
