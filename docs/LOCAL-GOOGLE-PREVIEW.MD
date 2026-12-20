# Local Google sign-in and signup

This is a restricted operator test, not public signup or hosted authentication.
Do not enable it on a shared project, forward the preview from the local machine,
or relax the owner profile, MFA or provider flags. Guest Studio is still the default.

## Prepare the exact test project

1. Choose a separate, approved Supabase project and a single Google test
   identity. Verify the project has no conflicting account or identity, Google is
   its only sign-in method, and manual linking and Supabase anonymous auth are off.
   Aftercut's guest path does not use Supabase anonymous auth.
2. Keep new accounts disabled until the [pre-create restriction](evidence/AC-035/GOOGLE-PRECREATE.MD)
   is installed and checked in that isolated project. Google Testing status does
   not restrict basic Sign in with Google to its test-user list. The app's callback
   check is a second boundary; it cannot undo an identity Supabase has already
   created or linked.
3. In the owner-managed Google Web OAuth client, register the isolated Supabase
   project's exact HTTPS URL ending in `/auth/v1/callback`. Add the client ID and
   secret directly to the isolated project's Google provider settings, not to
   Aftercut. In Supabase URL Configuration, add **only the exact app callback**
   `http://localhost:3002/auth/callback` for this flow. The Google callback and
   the app callback are different. Keep only the default identity scopes
   (OpenID, email, profile). Do not request offline Google access or any other
   scopes. No custom email SMTP, service-role key, or user-table migration is
   needed for this restricted Google-only path.

## Try both buttons

After the dedicated upstream test gate is qualified, set these in the ignored
`.env.local` of the review checkout. Bind to the **same** project and allowlisted
Google subject and verified email as the upstream policy; do not paste your values
into chat, source, logs or evidence.

```dotenv
AFTERCUT_AUTH_PREVIEW=restricted-google-v1
AFTERCUT_AUTH_GOOGLE=on
AFTERCUT_AUTH_EMAIL=off
AFTERCUT_AUTH_ORIGIN=http://localhost:3002
NEXT_PUBLIC_SUPABASE_URL=
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=
AFTERCUT_RESTRICTED_GOOGLE_PROJECT=
AFTERCUT_RESTRICTED_GOOGLE_SUBJECT=
AFTERCUT_RESTRICTED_GOOGLE_EMAIL=
```

Use the exact Supabase project URL, with no trailing slash, for both URL entries.
Use that project's modern publishable key, never a server key. The Google subject
is the identity identifier, not a Supabase user UUID, an email, or the OAuth
client ID. Have the owner enter the approved subject through a secure admin or
test setup; do not assume it from the email address. Keep owner-preview, Profile,
MFA, BYOK, and account-storage flags off for this test.

Run `npm run dev -- --hostname localhost --port 3002`. Open
`http://localhost:3002/signup`, deliberately choose **Continue with Google**, and
confirm the approved identity returns to Studio with an account sign-out action,
not access to the owner-only Profile. Sign out and repeat from `/login`. Confirm
the same Supabase account is reused. Check that cancellation and an unapproved
account do not establish a session. Use only authorized test accounts. Drafts
remain local; this step doesn't copy, upload, or generate anything. To stop,
restore `AFTERCUT_AUTH_PREVIEW=off` and restart.

Local intercepted tests don't prove a live Google callback or signup policy
installation. Production hosting and any public enrollment policy are separate
decisions.
