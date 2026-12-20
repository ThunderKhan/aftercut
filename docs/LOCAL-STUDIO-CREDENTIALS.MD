# Local Studio account security

The Account security page is available only in the existing localhost Google +
verified-password mode, with the additional opt-in
`AFTERCUT_STUDIO_CREDENTIALS_PREVIEW=verified-native-v1`. Leave it unset until
the exact approved project's settings and mail delivery are verified.

## Required setup

- Retain **Confirm email** and **Secure email change** on for the project's
  native Email provider. Verify both settings independently; the publishable
  key cannot verify hosted policy and the app does not alter it.
- Use the approved custom SMTP provider. Retain the default confirmation links
  and disable click tracking/URL rewriting for authentication mail.
- Allowlist exactly `http://localhost:3002/auth/studio-credentials/confirm` in
  addition to the existing Google and signup redirects, with no wildcards.
- Verify in a controlled account: password change and both email-change links
  (either order). No live Auth setting, SMTP credential or mail delivery is
  configured or verified by this code.

Ordinary users with a verified native email identity can change a password
after fresh current-password authentication. Changing an address is limited
to native-email-only accounts, avoiding changes to the same-email Google link.
Both links must be completed within 20 minutes in the initiating browser. The
first link alone does not complete the change. After an email/password update,
sign in again. This is a single-process localhost preview; restart discards
pending operations. Upstream may have completed the change even when the
browser response failed: check using the new credential before repeating it.

## Recovery not enabled

The current GoTrue recovery handler can confirm an unconfirmed user and
clear their password **without** setting the existing Email identity's
`email_verified` flag. Ordinary Aftercut sign-in correctly requires that
flag. Sending a reset before qualifying the target could leave the account
unable to sign in or repeat its original signup confirmation. The hosted
publishable SDK cannot check an unauthenticated target account's eligibility.
Recovery needs a separately approved, source-verified upstream gate that
issues and delivers reset mail only for already verified native Email
identities, without revealing existence to the requester. One candidate is
an audited Send Email Hook with a separately approved delivery setup and
verification of its provider and user payload; no hook is installed here.

[GoTrue recovery behavior](https://github.com/supabase/auth/blob/2732acc2ae3d/internal/api/verify.go#L348-L381)
· [Supabase password security](https://supabase.com/docs/guides/auth/password-security)
· [SMTP setup](https://supabase.com/docs/guides/auth/auth-smtp)
