# Studio Google enrollment on localhost

This mode lets any verified Google identity create or resume an ordinary
Studio session. It does not enable owner Profile, MFA tools, provider keys,
generation entitlements or cloud drafts. Guest drafts stay in the same browser.
The application is still local-only; this does not publish a URL for other people.

## Prepare Supabase

Use the existing dedicated Aftercut project and the verified Google-only policy
in the [enrollment runbook](evidence/AC-035/GOOGLE-ONLY-ENROLLMENT.MD). A
successful app callback does not control who can create an Auth record.
Keep Google as the only enabled provider; Email, Phone, other providers,
anonymous sign-ins, and manual linking are off for this mode. Google uses basic
identity scopes. No SMTP, service-role key, or additional profile table is needed.

Keep the deny-only probe and the normal enrollment hook distinct. Do not leave
the deny-only probe selected with the expectation that anyone can register.
Verify the exact hosted event before selecting the verified-Google-only policy.
Confirm that policy is active before opening registration. Once the right
policy and an authorized signup smoke test both pass, registration can remain on.
Do not remove a still-needed hook to make a test pass.

- In Google, use the existing dedicated Supabase project's exact HTTPS
  `/auth/v1/callback` as the authorized OAuth redirect.
- In Supabase, keep the exact Aftercut app redirect
  `http://localhost:3002/auth/callback` in the allowlist; do not add a wildcard
  or accidentally change another app's Site URL.
- Set Google's credentials directly in the Supabase dashboard, never in
  Aftercut, Git, screenshots or chat.

[Supabase Google setup](https://supabase.com/docs/guides/auth/social-sign-in/auth-google) ·
[redirect settings](https://supabase.com/docs/guides/auth/redirect-urls) ·
[Google audience rules](https://support.google.com/cloud/answer/15549945).

## Try it in Studio

In the ignored `.env.local`, reuse the existing public project URL and its
publishable key. Set the public enrollment project to **the same exact project
URL**; that is the operator's attestation that the upstream policy is in place.
A publishable app key cannot inspect the dashboard's Auth configuration.

```dotenv
AFTERCUT_AUTH_PREVIEW=public-google-v1
AFTERCUT_AUTH_GOOGLE=on
AFTERCUT_AUTH_EMAIL=off
AFTERCUT_AUTH_ORIGIN=http://localhost:3002
NEXT_PUBLIC_SUPABASE_URL=
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=
AFTERCUT_PUBLIC_GOOGLE_PROJECT=
```

Do not use a Supabase secret/service-role key. No tester subject, email allowlist
or owner flags are needed in this mode. Keep hosted, production and non-loopback
deployments off. Restart with
`npm run dev -- --hostname localhost --port 3002`.

Open `http://localhost:3002/signup` or the landing page's **Sign up** link
and deliberately choose **Continue with Google**. An authorized first account
should land in Studio; sign out and return through `/login` to verify that
the same account is reused. Sign in never downloads or uploads guest drafts
or enables a model. Only test accounts the operator is authorized to use;
do not paste a callback URL, authorization code, email or token in a report.
Keep the remaining assurance gates separate before any hosted release.

This Google-only mode deliberately does not show an email form. See the
[separate Google + verified email/password configuration](LOCAL-GOOGLE-EMAIL.MD) if both entry
methods are wanted; do not change the Google-only settings in place.
