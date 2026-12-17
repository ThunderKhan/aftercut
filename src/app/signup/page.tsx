import type { Metadata } from "next";
import Link from "next/link";

import styles from "./signup.module.css";

export const metadata: Metadata = {
  title: "Create an account | Aftercut",
  description: "Check account registration availability or start an Aftercut guest draft.",
};

export default function SignUpPage() {
  return (
    <main className={styles.page} aria-labelledby="signup-title">
      <div className={styles.card}>
        <Link href="/" className={styles.brand} prefetch={false}>Aftercut</Link>
        <h1 id="signup-title">Create an Aftercut account</h1>
        <p>New account registration isn’t available in this preview. You can still start a guest draft without an account.</p>
        <Link href="/studio/new" className={styles.primary} prefetch={false}>Start a guest draft</Link>
        <p className={styles.existing}>Already have an account? <Link href="/login" prefetch={false}>Log in</Link></p>
      </div>
    </main>
  );
}
