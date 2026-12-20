# Local Studio: Google and confirmed email/password

This opt-in local mode reuses the existing **First name**, **Last name**,
**Email**, and **Password** sign-up form alongside Google. Sign in reuses the
existing email/password and Google controls; guest Studio remains available.
Names are stored as display-only metadata. A new email account can sign in only
after confirming its address. Open the confirmation link once, in the same
browser, within 20 minutes. Passwords are never truncated: signup requires at
least 12 characters and both forms accept at most 72 UTF-8 bytes.

## Hosted prerequisites (not performed by this change)

Keep the existing Google-only hook and `public-google-v1` available.
The owner must qualify the **same** Aftercut project before enabling the
combined dev mode. Keep new registrations closed while swapping hooks:
verify Google, **Email** and **Confirm email**; keep unrelated providers,
anonymous auth and manual linking off. Verify the current hosted native-email
event against the reviewed source before selecting the separate
[`aftercut_google_email_internal.before_user_created`](evidence/AC-035/GOOGLE-EMAIL-ENROLLMENT.review.sql)
hook. It reuses the Google predicate and admits native Email registration;
it does not add storage, accounts or credentials. The application requires an
authoritative, verified email identity and the matching signed method for signup
confirmation or password sign-in. Do not treat the application flag as proof
that hosted Auth has been configured correctly; never disable Confirm email.

Allowlist exactly `http://localhost:3002/auth/studio-password` for confirmation
and the existing `http://localhost:3002/auth/callback` for Google. The default
Supabase email confirmation link returns a one-time PKCE code to the app in the
same browser. No wildcard, custom email template, SMTP secret, or callback URL
with a real code is needed in application configuration or chat.

[Supabase's built-in SMTP](https://supabase.com/docs/guides/auth/auth-smtp)
is best-effort, limited to organization team addresses and currently two emails
per hour. Public sign-up needs separately approved custom SMTP or a Send Email
hook and abuse controls. Test one controlled new email signup and one returning
sign-in before advertising that path. No password-reset or resend workflow is
provided by this change; a recovery callback cannot become a Studio session.
Use Google if that is how the account was created. The app does not set a
password for an existing Google account or link records by email itself.

## Local configuration after the prerequisites are verified

```dotenv
AFTERCUT_AUTH_PREVIEW=public-google-password-v1
AFTERCUT_AUTH_ORIGIN=http://localhost:3002
AFTERCUT_AUTH_GOOGLE=on
AFTERCUT_AUTH_EMAIL=on
AFTERCUT_PUBLIC_GOOGLE_PASSWORD_PROJECT=<exact existing Supabase URL>
```

Use the same `NEXT_PUBLIC_SUPABASE_URL` value and the existing publishable
key; restart with `npm run dev -- --hostname localhost --port 3002`. The existing
Google-only mode still uses its own explicit setting. No production build
enables the new mode.

Supabase handles [identity linking](https://supabase.com/docs/guides/auth/auth-identity-linking).
Accepted linked records must share one confirmed address and the same user ID.
For a linked Google sign-in, Google must be
[authoritative for the mailbox](https://developers.google.com/identity/gsi/web/guides/verify-google-id-token);
otherwise sign in with the verified email/password identity. Ordinary Studio
sessions do not grant owner Profile, MFA, provider credentials, cloud drafts,
or model generation access. Switching modes does not delete any accounts.
