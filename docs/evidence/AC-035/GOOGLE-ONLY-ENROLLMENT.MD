# Google-only account enrollment: review and activation gates

**Review artifact, not an installation or a claim that registration is on.**
The [SQL policy](GOOGLE-ONLY-ENROLLMENT.review.sql) is for account enrollment
through native Google Auth. It is not a client access check, an email ownership
check, a production deployment, or a grant of access to Profile, projects, MFA,
BYOK, or providers. It stores no data and accepts no non-Google signup paths.

## What is checked

The hook accepts a native new-user event only if Supabase provides a single
Google provider, an explicitly non-anonymous user, a Google issuer, a typed
verified-email flag, a nonempty case-sensitive Google subject, and matching
Google and Supabase email fields. The email comparison ignores ASCII case but
not whitespace, aliases or tags. No approved-address or domain list is used.
Response errors are generic. Only the Auth service database role is granted
execution; the function runs with invoker rights and needs no table or policy.

The [pinned Supabase Google adapter](https://github.com/supabase/auth/blob/2732acc2ae3ded09b71f5964decc631b8a2fe6bb/internal/api/provider/google.go),
[external pre-create path](https://github.com/supabase/auth/blob/2732acc2ae3ded09b71f5964decc631b8a2fe6bb/internal/api/hooks.go),
[new-user model](https://github.com/supabase/auth/blob/2732acc2ae3ded09b71f5964decc631b8a2fe6bb/internal/api/signup.go) and
[ID-token flow](https://github.com/supabase/auth/blob/2732acc2ae3ded09b71f5964decc631b8a2fe6bb/internal/api/token_oidc.go)
show why these fields come from verified Google data on first creation. This is
not a blanket trust of editable User Metadata. Google ID token issuers and the
exact Google UserInfo issuer set by Supabase's native adapter are supported.
Verify the shape and provenance on the **actual hosted build** before leaving
enrollment on; the offline fixtures cannot establish that. The app must verify
the server-returned Google identity on callback. Use Google subject, not email,
as the Google account identifier. Google can report a third-party mailbox
verified even if mailbox ownership has since changed.

## Dashboard activation and rollback

1. **Keep new registration off.** In the explicitly approved Aftercut project,
   verify the exact project, existing Auth settings and current hook before
   making any changes. In [Supabase Auth general configuration](https://supabase.com/docs/guides/auth/general-configuration)
   keep **Allow new users to sign up** off while staging or changing the hook.
   Verify Google is the only enabled sign-in provider; email/phone sign-ins,
   other providers, anonymous sign-ins and manual linking must stay off for
   this rollout. Verify basic Google identity scopes and exact callback URLs
   without opening broader scopes or wildcard redirect paths. Stop if changing
   provider settings would strand existing users; do not delete them.
2. **Check identities and direct API access first.** The pre-create hook is not
   invoked for returning users or Supabase automatic linking. Disabling manual
   link does not disable automatic email-based linking. Review for incompatible
   legacy identities or possible collisions under authorized admin access;
   retain only redacted conclusions, never raw user data. Verify ordinary
   authenticated identities cannot access reserved data, owner endpoints or
   grants, including through Supabase's direct Data API, and retain owner MFA.
   Stop on a collision or uncertain privileges; do not grant or remove elevated
   access to make verification pass.
3. **Stage while closed, then qualify the exact hosted hook.** Apply only this
   reviewed policy after separate authorization. Inspect actual schema ownership,
   role grants and selected hook. In **Auth Hooks → Before User Created**, select
   the intended function, not an existing unrelated hook. If a temporary probe
   is in use, keep registration **off** before replacing it; the new function has
   its own name and does not replace anything in SQL. Check failure on missing or
   nonqualifying shapes before any approved enrollment check. Do not log claims,
   provider metadata, auth event payloads, account emails or OAuth tokens.
4. **Require a controlled acceptance check before persistent opening.** A
   separately approved verification window must start from a closed project,
   prove the exact hosted hook and a qualifying native Google creation path
   with an authorized test account, and end with registrations off if any
   scope or behavior is unresolved. Verify denial of non-Google registration,
   preserving a returning verified Google identity and guest mode, and no
   owner privileges on the ordinary session. Do not leave enrollment enabled
   based on rendered buttons, SQL-only evidence or a successful existing-user
   login.
5. **Rollback by closing enrollment first.** Turn **Allow new users to sign up**
   off before reverting any hook or provider setting. Confirm the saved state,
   preserve unrelated settings, and verify existing allowed Google sign-in and
   guest entry. Unselect the new hook only if needed, with the switch still off.
   Disabling enrollments cannot undo accounts or links that already exist, and
   does not revoke their sessions. Treat cleanup or session revocation as
   separate owner-approved work.

[Supabase hook contract](https://supabase.com/docs/guides/auth/auth-hooks/before-user-created-hook) ·
[Hook permissions](https://supabase.com/docs/guides/auth/auth-hooks) ·
[Supabase identity linking](https://supabase.com/docs/guides/auth/auth-identity-linking) ·
[Google OpenID claims](https://developers.google.com/identity/openid-connect/openid-connect) ·
[Google verification and third-party mailbox caveat](https://developers.google.com/identity/gsi/web/guides/verify-google-id-token)

## Disconnected proof

In a fresh disposable PostgreSQL database, create `NOLOGIN` fixture roles named
`anon`, `authenticated`, `service_role` and `supabase_auth_admin`. Run the review
SQL as database owner, then run the [proof](GOOGLE-ONLY-ENROLLMENT.proof.sql) with
stop-on-error. The proof checks role grants, verifies no storage is created,
and exercises accepted native Google shapes and fail-closed synthetic inputs.
The proof never uses Google or a Supabase project.

## Original Aftercut project: staged, not selected

On 20 December 2026 the reviewed function was staged as the dormant migration
`20261220055406`. Its selector is **Postgres → aftercut_google_enrollment_internal
→ before_user_created**. The deny-only probe was not removed or selected by this
migration, and the Auth hook and signup settings were not changed. The migration
does not need to be reapplied on that project. With synthetic inputs, the hosted
SQL function accepted 4 expected verified-Google shapes and denied 12
nonqualifying inputs. The Auth database role had usage and execute, client roles
and PUBLIC did not, and no table or Auth account was created. This is not a
test of the real hosted GoTrue event or Google consent.
