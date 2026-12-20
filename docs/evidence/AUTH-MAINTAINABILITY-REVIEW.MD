# Auth maintainability review

Baseline: [6cead48](https://github.com/ThunderKhan/aftercut/commit/6cead48e035ef26f755c5c7fedb80e55711d04dd). Reviewed login/signup, Google and email/password starts and returns, session and sign-out, guest navigation, and downstream owner checks. The review changes neither hosted Auth settings nor who can enroll.

## Changes

- Google starts share destination parsing; the restricted and owner signup routes still require their exact callback and PKCE parameters. Legacy Google sign-in keeps its previous checks. The two guarded callbacks share the account/provider identity shape, but not email, owner ID, intent or claim freshness policy.
- Local connection settings validate in one place. Owner and restricted config readers still return only their own mode. Cookie reading, cleanup and revocation share small internal operations, not an account namespace. Private JSON and redirect responses reuse the existing cache/referrer rules.
- Auth forms share Google button markup and repeated name fields. The 83-line signup stylesheet had no import in the tracked source and was removed. The login stylesheet is still imported by MFA and remains.
- Added negative checks for failed and canceled returns preserving an existing session, namespace-specific expiry and cleanup, incompatible settings, and restricted access staying closed before any model or generation request. The allowlist SQL and account schema are unchanged.

## Size and boundaries

Counted physical lines, including comments and whitespace, in authored TypeScript/TSX and CSS under `src/server/auth`, `src/app/auth`, `src/app/_access`, `src/app/login`, `src/app/signup`, `src/app/profile`, `src/app/api/profile`, plus the Studio profile menu and the account MFA/profile service contracts. Tests, docs, generated and vendored files are excluded.

| Scope | Before | After |
|---|---:|---:|
| TypeScript and TSX | 2,551 | 2,552 |
| CSS | 640 | 557 |
| Total | 3,191 | 3,109 |

No reachability evidence justified removing the owner signup, MFA, email or password flows. The goal was maintainable boundaries and actual dead-code removal, not hiding logic in different directories. No production enrollment, real sign-in, live credential use, or deployment is qualified by this review. The [Google enrollment prerequisites](AC-035/GOOGLE-PRECREATE.MD) still apply.

## Verified locally in this review

- Production build, strict typecheck, lint, dependency/import/secret checks, **293 unit tests**, and **20 ticket validator tests** passed.
- Ten production Chromium checks passed when run serially: desktop and phone guest/account navigation, both forms’ error and focus behavior, account-link fallbacks, and owner/restricted/guest profile-menu behavior. The first broader parallel run was interrupted after timing out and is not claimed as passed.
- Three configured Chromium scenarios passed through both sign-in and signup: phone, desktop, and phone with JavaScript off. Those deliberately intercepted the Google POST and did not contact a real provider. The route tests separately used the real pinned Supabase SDK with fully intercepted HTTP for start, callback, session and sign-out.
