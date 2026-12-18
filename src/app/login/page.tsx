import type { Metadata } from "next";
import Link from "next/link";

import { AccessPage } from "@/app/_access/access-page";
import styles from "@/app/_access/access.module.css";
import { getPreviewAuth } from "@/server/auth/config";
import { type LoginNotice, loginNotices } from "@/server/auth/http";
import { getLocalMfaConfig } from "@/server/auth/mfa-local";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Sign in | Aftercut",
  description: "Continue to Aftercut Studio as a guest or sign in on a configured preview.",
  referrer: "same-origin",
  robots: { index: false, follow: false },
};

type LoginPageProps = { searchParams: Promise<{ result?: string | string[] }> };

export default async function LoginPage({ searchParams }: LoginPageProps) {
  const config = getPreviewAuth();
  const result = (await searchParams).result;
  const notice = typeof result === "string" && Object.hasOwn(loginNotices, result)
    ? loginNotices[result as LoginNotice]
    : null;
  const intro = config
    ? "Your guest drafts stay in this browser. Signing in won’t move them to your account."
    : "Account sign-in is off in this preview. You can still open drafts saved in this browser or start a new one.";

  return (
    <AccessPage mode="login" intro={intro}>
      {notice && (config || result !== "unavailable") && (
        <p className={styles.notice} role="status">{notice}</p>
      )}
      <div className={styles.actions}>
        {config?.google && (
          <form method="post" action="/auth/google">
            <button className={styles.primary} type="submit">Continue with Google</button>
          </form>
        )}
        {config?.emailRecipient && (
          <form className={styles.email} method="post" action="/auth/email">
            <label htmlFor="preview-email">Preview email address</label>
            <input id="preview-email" name="email" type="email" required maxLength={254}
              autoComplete="email" aria-describedby="preview-email-help" />
            <p id="preview-email-help">Open the sign-in link in this browser within 20 minutes.</p>
            <button className={config.google ? styles.secondary : styles.primary} type="submit">
              Request sign-in link
            </button>
          </form>
        )}
        <Link className={config ? styles.guest : styles.primary} href="/studio" prefetch={false}>
          Continue as a guest
        </Link>
      </div>
      {config && (
        <div className={styles.utility}>
          {getLocalMfaConfig() && <Link href="/login/mfa" prefetch={false}>Verify with authenticator</Link>}
          <form method="post" action="/auth/signout">
            <button type="submit">Sign out of this browser</button>
          </form>
        </div>
      )}
    </AccessPage>
  );
}
