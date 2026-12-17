import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { getSignupConfig } from "@/server/auth/google-signup";
import { mfaDirectoryReady } from "@/server/auth/mfa-local";
import styles from "./signup.module.css";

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
  return (
    <main className={styles.page} aria-labelledby="signup-title">
      <div className={styles.card}>
        <Link href="/" className={styles.brand} prefetch={false}>
          <Image src="/landing-tempo/aftercut-icon.svg" alt="" width={32} height={32} />Aftercut
        </Link>
        <h1 id="signup-title">Create an Aftercut account</h1>
        {enabled ? <>
          <p>Use the approved Google account. If you’ve used it here before, you’ll sign in to your existing account.</p>
          {failed && <p role="alert">Google sign-up didn’t finish. Try again with the approved account or continue as a guest.</p>}
          <form action="/auth/signup" method="post">
            <button type="submit" className={styles.primary}>Continue with Google</button>
          </form>
        </> : (
          <p>New account registration isn’t available in this preview. You can write, review and export a guest draft without signing in.</p>
        )}
        <Link href="/studio/new" className={enabled ? styles.link : styles.primary} prefetch={false}>Start a guest draft</Link>
        <p className={styles.existing}>Already have an account? <Link href="/login" prefetch={false}>Log in</Link></p>
      </div>
    </main>
  );
}
