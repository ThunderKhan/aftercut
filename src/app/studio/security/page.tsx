import type { Metadata } from "next";
import Link from "next/link";

import { getStudioCredentialsConfig } from "@/server/auth/studio-credentials";
import styles from "./security.module.css";
import "../studio-palette.css";

export const metadata: Metadata = {
  title: "Account security | Aftercut",
  referrer: "no-referrer",
  robots: { index: false, follow: false },
};
export const dynamic = "force-dynamic";

const messages = {
  "email-requested": "If the request can be completed, check both your current and new inboxes. Confirm both links from this browser within 20 minutes.",
  "email-updated": "Email updated. Sign in with your new email address.",
  "password-updated": "Password changed. Sign in again with your new password.",
  unconfirmed: "The change could not be confirmed. Check your details or sign in again before trying once more.",
} as const;

export default async function SecurityPage({ searchParams }: { searchParams: Promise<{ result?: string }> }) {
  const ready = getStudioCredentialsConfig();
  const { result } = await searchParams;
  const message = typeof result === "string" && Object.hasOwn(messages, result)
    ? messages[result as keyof typeof messages] : null;
  const complete = result === "email-updated" || result === "password-updated";

  return <main className={styles.page}>
    <div className={styles.content}>
      <Link href="/settings?section=account">Back to Account</Link>
      <h1>Account security</h1>
      {message && <p role="status">{message}</p>}
      {!ready ? <p>Account security changes aren’t available here.</p> : complete ? (
        <Link href="/login">Sign in</Link>
      ) : <>
        <section aria-labelledby="change-email">
          <h2 id="change-email">Change email address</h2>
          <p className={styles.hint}>For accounts that use email and password only. You’ll confirm from both addresses.</p>
          <form method="post" action="/auth/studio-credentials">
            <input name="action" type="hidden" value="change-email" />
            <label>New email address<input name="email" type="email" autoComplete="email" required maxLength={254} /></label>
            <label>Current password<input name="currentPassword" type="password" autoComplete="current-password" required maxLength={256} /></label>
            <button type="submit">Request email change</button>
          </form>
        </section>
        <section aria-labelledby="change-password">
          <h2 id="change-password">Change password</h2>
          <form method="post" action="/auth/studio-credentials">
            <input name="action" type="hidden" value="change-password" />
            <label>Current password<input name="currentPassword" type="password" autoComplete="current-password" required maxLength={256} /></label>
            <label>New password<input name="password" type="password" autoComplete="new-password" required minLength={12} maxLength={256} /></label>
            <label>Confirm new password<input name="confirm" type="password" autoComplete="new-password" required minLength={12} maxLength={256} /></label>
            <p className={styles.hint}>Use at least 12 characters.</p>
            <button type="submit">Change password</button>
          </form>
        </section>

      </>}
    </div>
  </main>;
}
