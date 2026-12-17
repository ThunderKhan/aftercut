# Google signup and profile readiness

**Closed.** Existing local Google sign-in is not authorization for registration.
[Supabase general configuration](https://supabase.com/docs/guides/auth/general-configuration)
controls whether new users can sign up. [Supabase identity linking](https://supabase.com/docs/guides/auth/auth-identity-linking)
can link same-email identities before an app callback sees a session. Do not
try to prevent or reverse that after exchanging the OAuth code.

- Qualify an exact isolated Google-only project, registration policy,
  existing identities and callback allowlist separately. Exclude mixed,
  legacy or conflicting identities; disabling manual linking is not sufficient.
- Before exposing a signup action, review a separate purpose-bound and
  single-use PKCE flow with isolated verifier storage and failure cleanup.
  Preserve existing login and MFA. Verify the server-issued permanent user,
  exact project/issuer, account UUID, session claims and immutable Google
  subject before considering promotion. Do not use email as the account key.
- No profile storage, OAuth routes, keys, receipts, or provider settings are
  enabled by these source files. The profile SQL is review-only, not applied.
  A profile route would use a fresh verified owner with a scoped AAL2 bearer,
  fixed qualified project, same-origin request, and a revision-checked write.
  Any provider name prefill must be optional and editable. Display names never
  establish identity or access. Keep data out of URLs, logs and public exports.
- Owner qualification must distinguish new Google enrolment, repeat Google
  authorization, rejected conflicting identities, missing/expired verifier,
  and AAL1, anonymous, or foreign access to profiles. No operational proof
  was gathered here.
