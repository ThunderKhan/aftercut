import type { Metadata } from "next";
import Link from "next/link";

import { AccessForm, StudioGoogleForm } from "@/app/_access/access-form";
import { AccessPage } from "@/app/_access/access-page";
import styles from "@/app/_access/access.module.css";
import { getPasswordAuth, getPreviewAuth, getStudioGoogleAuth } from "@/server/auth/config";
import { type LoginNotice, loginNotices } from "@/server/auth/http";
import { getLocalMfaConfig } from "@/server/auth/mfa-local";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Sign in | Aftercut",
  description: "Sign in to Aftercut or continue to Studio as a guest.",
  referrer: "same-origin",
  robots: { index: false, follow: false },
};

type LoginPageProps = { searchParams: Promise<{ result?: string | string[] }> };

export default async function LoginPage({ searchParams }: LoginPageProps) {
  const studioGoogle = getStudioGoogleAuth();
  const config = studioGoogle ? null : getPreviewAuth();
  const result = (await searchParams).result;
  const notice = typeof result === "string" && Object.hasOwn(loginNotices, result)
    ? loginNotices[result as LoginNotice]
    : null;

  return (
    <AccessPage mode="login">
      {notice && <p className={styles.notice} role="status">{notice}</p>}
      {studioGoogle && "publicPassword" in studioGoogle
        ? <AccessForm mode="login" google password studioPassword />
        : studioGoogle ? <StudioGoogleForm publicSignup={"publicGoogle" in studioGoogle} /> : (
        <AccessForm mode="login" google={Boolean(config?.google)} password={Boolean(getPasswordAuth())}
          emailLink={Boolean(config?.emailRecipient)} />
      )}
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
