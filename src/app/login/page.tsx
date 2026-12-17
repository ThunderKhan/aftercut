import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";

import { getPreviewAuth } from "@/server/auth/config";
import { type LoginNotice, loginNotices } from "@/server/auth/http";
import { getLocalMfaConfig } from "@/server/auth/mfa-local";

import styles from "./sign-in.module.css";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Sign in | Aftercut",
  description: "Continue to Aftercut Studio as a guest or sign in on a configured preview.",
  robots: { index: false, follow: false },
};

type LoginPageProps = { searchParams: Promise<{ result?: string | string[] }> };

export default async function LoginPage({ searchParams }: LoginPageProps) {
  const config = getPreviewAuth();
  const result = (await searchParams).result;
  const notice = typeof result === "string" && Object.hasOwn(loginNotices, result)
    ? loginNotices[result as LoginNotice]
    : null;

  return (
    <main className={styles.stage} id="main" aria-labelledby="sign-in-title">
      <div className={styles.card}>
        <Link href="/" className={styles.mark} aria-label="Aftercut home" prefetch={false}>
          <Image src="/landing-tempo/aftercut-icon.svg" width={44} height={44} alt="" />
        </Link>
        <h1 id="sign-in-title">Sign in to Aftercut</h1>
        <p className={styles.intro}>Your local drafts stay in this browser. Signing in doesn’t move them to an account.</p>

        {notice && <p className={styles.notice} role="status">{notice}</p>}

        {config ? (
          <section className={styles.auth} aria-label="Account options">
            {config.google && (
              <form method="post" action="/auth/google">
                <button className={styles.primary} type="submit">Continue with Google</button>
              </form>
            )}
            {config.emailRecipient && (
              <form className={styles.email} method="post" action="/auth/email">
                <label htmlFor="preview-email">Preview email address</label>
                <input id="preview-email" name="email" type="email" required maxLength={254}
                  autoComplete="email" aria-describedby="preview-email-help" />
                <p id="preview-email-help">Open the sign-in link in this browser within 20 minutes.</p>
                <button className={config.google ? styles.secondary : styles.primary} type="submit">Request sign-in link</button>
              </form>
            )}
            <Link className={styles.guestLink} href="/studio" prefetch={false}>Continue as a guest</Link>
            <div className={styles.utility}>
              {getLocalMfaConfig() && <Link href="/login/mfa" prefetch={false}>Verify with authenticator</Link>}
              <form method="post" action="/auth/signout">
                <button type="submit">Sign out of this browser</button>
              </form>
            </div>
          </section>
        ) : (
          <div className={styles.auth}>
            <p className={styles.unavailable}>Account sign-in is turned off in this preview.</p>
            <Link className={styles.primary} href="/studio" prefetch={false}>Continue as a guest</Link>
          </div>
        )}
      </div>
    </main>
  );
}
