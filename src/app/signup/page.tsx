import type { Metadata } from "next";
import Link from "next/link";

import { AccessPage } from "@/app/_access/access-page";
import styles from "@/app/_access/access.module.css";
import { getSignupConfig } from "@/server/auth/google-signup";
import { mfaDirectoryReady } from "@/server/auth/mfa-local";

export const dynamic = "force-dynamic";
export const metadata: Metadata = {
  title: "Create an account | Aftercut",
  description: "Check account registration availability or start an Aftercut guest draft.",
  referrer: "same-origin",
  robots: { index: false, follow: false },
};

export default async function SignUpPage({ searchParams }: { searchParams: Promise<{ result?: string }> }) {
  const enabled = Boolean(getSignupConfig()) && await mfaDirectoryReady();
  const failed = (await searchParams).result === "failed";
  const intro = enabled
    ? "Use your approved Google account. If you’ve used it here before, you’ll sign in to your existing account."
    : "New account registration isn’t available in this preview. You can write, review and export a release as a guest.";

  return (
    <AccessPage mode="signup" intro={intro}>
      {enabled && failed && (
        <p className={styles.notice} role="alert">
          Google sign-up didn’t finish. Try again with the approved account or continue as a guest.
        </p>
      )}
      <div className={styles.actions}>
        {enabled && (
          <form action="/auth/signup" method="post">
            <button type="submit" className={styles.primary}>Continue with Google</button>
          </form>
        )}
        <Link href="/studio/new" className={enabled ? styles.guest : styles.primary} prefetch={false}>
          Start a guest draft
        </Link>
      </div>
    </AccessPage>
  );
}
