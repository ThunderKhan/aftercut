import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";

import { getPreviewAuth } from "@/server/auth/config";
import { type LoginNotice, loginNotices } from "@/server/auth/http";
import { getLocalMfaConfig } from "@/server/auth/mfa-local";

import { AuthShell } from "../_auth/AuthShell";
import { GoogleMark } from "../_auth/GoogleMark";
import { AuthFormPreview } from "../_auth/AuthFormPreview";
import styles from "../_auth/auth-shell.module.css";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Sign in | Aftercut",
  description: "Sign in to your Aftercut account.",
  robots: { index: false, follow: false },
};

const formNotices = {
  ...loginNotices,
  unavailable: "Account sign-in is off here.",
  "email-failed": "Couldn’t request a sign-in link. Try again.",
  "sign-in-failed": "Sign-in didn’t finish. Try again.",
  "signed-out": "Signed out of this browser.",
};

type LoginPageProps = { searchParams: Promise<{ result?: string | string[] }> };

export default async function LoginPage({ searchParams }: LoginPageProps) {
  const config = getPreviewAuth();
  const googleEnabled = Boolean(config?.google);
  const emailEnabled = Boolean(config?.emailRecipient);
  const result = (await searchParams).result;
  const notice = typeof result === "string" && Object.hasOwn(formNotices, result)
    ? formNotices[result as LoginNotice]
    : null;

  return (
    <AuthShell id="main" labelledBy="sign-in-title">
      <Link href="/" className={styles.mark} aria-label="Aftercut home" prefetch={false}>
        <Image src="/landing-tempo/aftercut-icon.svg" width={32} height={32} alt="" />Aftercut
      </Link>
      <h1 id="sign-in-title">Sign in to Aftercut</h1>

      {notice && <p className={styles.notice} role="status">{notice}</p>}

      <section className={styles.auth} aria-label="Account options">
        <form className={styles.auth} method="post" action="/auth/google">
          <button type="submit" className={`${styles.secondary} ${styles.googleButton}`} disabled={!googleEnabled}
            aria-describedby={googleEnabled ? undefined : "login-google-state"}><GoogleMark />Continue with Google</button>
          {!googleEnabled && <p id="login-google-state" className={styles.srOnly}>Google sign-in is unavailable.</p>}
        </form>
        {emailEnabled ? (
          <form className={styles.email} method="post" action="/auth/email">
            <label htmlFor="preview-email">Email address</label>
            <input id="preview-email" name="email" type="email" spellCheck={false} placeholder="john.doe@example.com" required maxLength={254}
              autoComplete="email" aria-describedby="preview-email-help" />
            <p id="preview-email-help" className={styles.controlNote}>
              Open the sign-in link in this browser within 20 minutes.
            </p>
            <button className={googleEnabled ? styles.secondary : styles.primary} type="submit"
              aria-describedby="preview-email-help">Request sign-in link</button>
          </form>
        ) : <AuthFormPreview intent="login" />}
        {config && (
          <div className={styles.utility}>
            {getLocalMfaConfig() && <Link href="/login/mfa" prefetch={false}>Verify with authenticator</Link>}
            <form method="post" action="/auth/signout">
              <button type="submit">Sign out of this browser</button>
            </form>
          </div>
        )}
      </section>
      <p className={styles.existing}>New to Aftercut? <Link href="/signup" prefetch={false}>Sign up</Link></p>
    </AuthShell>
  );
}
