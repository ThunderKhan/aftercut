import type { Metadata } from "next";
import Link from "next/link";

import { getPreviewAuth } from "@/server/auth/config";
import { type LoginNotice, loginNotices } from "@/server/auth/http";
import { getLocalMfaConfig } from "@/server/auth/mfa-local";

import "./login.css";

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
    <main className="account-entry" id="main">
      <p className="account-entry__eyebrow">Aftercut Studio</p>
      <h1>Studio access</h1>
      <p>Your local drafts stay in this browser. Signing in doesn’t copy them to an account.</p>
      {notice && <p className="account-entry__notice" role="status">{notice}</p>}
      <Link className="account-entry__primary" href="/studio">Continue as a guest</Link>
      {!config && <p>Account sign-in is turned off in this preview.</p>}
      {config && (
        <section aria-label="Account preview">
          {config.google && (
            <form method="post" action="/auth/google">
              <button type="submit">Continue with Google</button>
            </form>
          )}
          {config.emailRecipient && (
            <form method="post" action="/auth/email">
              <p>Open the link in this same browser within 20 minutes.</p>
              <label htmlFor="preview-email">Preview email address</label>
              <input id="preview-email" name="email" type="email" required maxLength={254} autoComplete="email" />
              <button type="submit">Request sign-in link</button>
            </form>
          )}
          {getLocalMfaConfig() && <p><Link href="/login/mfa" prefetch={false}>Verify with authenticator</Link></p>}
          <form method="post" action="/auth/signout">
            <button type="submit">Sign out of this browser</button>
          </form>
        </section>
      )}
    </main>
  );
}
