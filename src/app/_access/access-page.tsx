import Image from "next/image";
import Link from "next/link";
import type { ReactNode } from "react";

import { AccessSwitchLink } from "./access-navigation";
import styles from "./access.module.css";

type AccessPageProps = {
  mode: "login" | "signup";
  children: ReactNode;
};

export function AccessPage({ mode, children }: AccessPageProps) {
  const signUp = mode === "signup";
  const still = signUp ? "coast" : "screening";

  return (
    <div className={signUp ? styles.page : `${styles.page} ${styles.login}`} data-auth-page={signUp ? "/signup" : "/login"}>
      <header className={styles.header}>
        <Link className={styles.brand} href="/" aria-label="Aftercut home" prefetch={false}>
          <Image src="/landing-tempo/aftercut-icon.svg" alt="" width={32} height={32} />
          Aftercut
        </Link>
        <AccessSwitchLink href={signUp ? "/login" : "/signup"}>
          {signUp ? "Log in" : "Sign up"}
        </AccessSwitchLink>
      </header>

      <main className={styles.entry} id="main" aria-labelledby="access-title">
        <h1 id="access-title">{signUp ? "Create an account" : "Sign in to Aftercut"}</h1>
        {children}
        <Link className={styles.guest} href={signUp ? "/studio/new" : "/studio"} prefetch={false}>
          {signUp ? "Start a guest draft" : "Continue as a guest"}
        </Link>
      </main>

      <picture className={styles.still}>
        <source media="(min-width: 56rem) and (min-aspect-ratio: 1/1) and (max-aspect-ratio: 12/5)"
          srcSet={`/access/${still}.webp`} />
        <Image src={`/access/${still}-wide.webp`} alt="" fill unoptimized loading="eager" />
      </picture>

      <footer className={styles.footer}>
        <Link href="/docs" prefetch={false}>Docs</Link>
        <Link href="/docs#privacy" prefetch={false}>Privacy</Link>
      </footer>
    </div>
  );
}
