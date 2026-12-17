import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { getSignupConfig } from "@/server/auth/google-signup";
import { getLocalMfaConfig, mfaDirectoryReady } from "@/server/auth/mfa-local";
import { ProfileForm } from "./profile-form";
import styles from "../signup/signup.module.css";

export const dynamic = "force-dynamic";
export const metadata: Metadata = {
  title: "Your profile | Aftercut",
  robots: { index: false, follow: false },
  referrer: "same-origin",
};

export default async function ProfilePage() {
  const configured = getSignupConfig();
  const ready = configured && getLocalMfaConfig() && await mfaDirectoryReady();
  return (
    <main className={styles.page}>
      <div className={styles.card}>
        <Link href="/" className={styles.brand} prefetch={false}>
          <Image src="/landing-tempo/aftercut-icon.svg" alt="" width={32} height={32} />Aftercut
        </Link>
        <h1>Your profile</h1>
        {ready ? <ProfileForm /> : (
          <p>{configured
            ? "The preview operator must verify the Supabase owner ID and enable authenticator access before you can save your name."
            : "Account profiles are unavailable in this preview."}</p>
        )}
        <p className={styles.existing}>
          <Link href="/login" prefetch={false}>Log in</Link>
          <Link href="/studio/new" prefetch={false}>Start a guest draft</Link>
        </p>
      </div>
    </main>
  );
}
