# Aftercut: local owner setup (Windows / WSL)

This is the handoff for **one owner on one machine**, not a public deployment.
The normal dev server lets you write Guest Studio drafts with no account, API
key, or provider call. The one prepared guest example is on the homepage, not
inside new drafts. The account paths below are off by default.
This guide does not mean the cloud schema was applied, sign-in worked, or any
provider was qualified.
For expected behavior after setup, see the [owner-run local acceptance checklist](LOCAL-ACCEPTANCE.MD).

**Using someone else’s configured Studio?** Go to **Studio → Settings**
(`/settings`) to add, replace, or remove your own provider key if storage is enabled.
You do not need an environment file, Supabase access, or a terminal to manage
your key. The rest of this guide is for the operator setting up the preview.

## 1. Start in the right shell

- **Guest only:** use your Windows checkout and the [guest walkthrough](LOCAL-PREVIEW.MD).
  No setup below is needed.
- **Account preview:** from PowerShell, run `wsl.exe --list --verbose` to identify
  your WSL 2 distro, then open that distro. Use a separate checkout in its Linux
  home (for example, `~/src/aftercut`), not the Windows checkout or its
  `node_modules` under `/mnt/d`. [Microsoft WSL guidance](https://learn.microsoft.com/en-us/windows/wsl/interop).
  For a fresh Linux checkout, clone `https://github.com/ThunderKhan/aftercut.git`.
  In an existing clean Linux checkout, switch to `main` and pull fast-forward only.

Run this from the Linux checkout with **Node 24.24.0** and **npm 11.21.3** installed
in WSL, not Windows:

```sh
node -v
npm -v
git rev-parse --short HEAD
git check-ignore .env.local
node scripts/dependencies.mjs
```

The output should show the two pinned versions, the intended revision,
`.env.local`, and a passing lockfile check. These commands do not read or print
local secret values or contact Supabase or an AI provider. They do **not** check
whether anything is configured. Once the checks match, `npm ci` installs the
locked dependencies; install may require the npm registry. Create the ignored
`.env.local` from [the blank example](../.env.example) with owner-only permissions
if you don't already have one. Do not overwrite your existing file or paste any
configuration values into chat, GitHub, screenshots, or a diagnostic command.

## 2. Enable only the dedicated Google sign-in preview

1. Confirm the exact owner-controlled **dedicated Supabase project**, its actual
   plan/allowance, and the intended owner account. Do not change a project
   shared with another app. In your Google Web OAuth client, allow the
   dedicated Supabase project's HTTPS `/auth/v1/callback`. In Supabase, allow
   exactly `http://localhost:3002/auth/callback` for Aftercut. These are
   different callbacks. Put Google's client secret only in the authorized
   Supabase dashboard, not in Aftercut. See the
   [auth qualification record](evidence/AC-035/AUTH-PREPARATION.MD).
2. In the ignored operator settings set `AFTERCUT_AUTH_PREVIEW=local`,
   `AFTERCUT_AUTH_GOOGLE=on`, `AFTERCUT_AUTH_EMAIL=off`,
   `AFTERCUT_AUTH_ORIGIN=http://localhost:3002`, the exact project
   `NEXT_PUBLIC_SUPABASE_URL` (no trailing slash), and its
   `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`. Only the publishable key can use
   this public setting. Leave email off; SMTP and its callback are not qualified.
3. Stop any other process on port 3002. In WSL or Linux run:

   ```sh
   node scripts/byok-local.mjs
   ```

   Open `http://localhost:3002/login` and choose **Continue with Google** only in
   the authorized owner session. Keep exactly `localhost:3002` rather than
   `127.0.0.1`, a LAN address, HTTPS, a tunnel or a reverse proxy. The runner
   checks a direct loopback connection. If the Windows browser cannot reach it
   as loopback, use a browser in Linux/WSL rather than relaxing the guard.
   Normal dev and production startup do not enable account storage, MFA, or
   generation. Do not set the runner PID marker yourself.

### Optional: qualify Google registration separately

Ordinary `/login` uses `/auth/callback`. The restricted `/signup` flow uses `/auth/signup/callback` and stays closed unless the dedicated Google-only project, upstream owner restriction and existing identities have been reviewed. It is not needed to sign in or open a guest draft. Read the [Google signup and profile checklist](evidence/AC-046/GOOGLE-SIGNUP-READINESS.MD) before enabling any registration flag. Leave email off. If the same approved owner already exists, use that account; do not create another one for setup.

For a separately authorized first enrollment, identify the resulting confirmed Supabase user UUID privately. Continue below for MFA. Saving a name additionally requires the [review-only profile SQL](evidence/AC-046/PROFILE-OWNERSHIP.review.sql) and qualified owner access; do not apply this file to an existing project just to unblock signup. Neither onboarding nor profile setup calls an AI provider.

## 3. Verify the owner’s Supabase second factor

Once Google sign-in has been qualified on the dedicated project, identify the exact confirmed user UUID
in the dedicated Supabase Auth dashboard. It is not the Google account ID.
Follow the [local TOTP preparation](evidence/AC-036/TOTP-PREPARATION.MD):
create the private Linux-home `.aftercut-mfa` directory with mode `700`,
set `AFTERCUT_AUTH_MFA_PREVIEW=owner-totp-v1` and
`AFTERCUT_AUTH_MFA_OWNER_ID` in operator settings, then restart the same runner.
Choose **Verify with authenticator** at `/login` (or open `/login/mfa`), and
then **Check account access**. Where supported, set up a time-based authenticator
from a fresh Google sign-in, or use the existing verified factor. Enter the
six-digit code only here. A Google two-step sign-in does not itself create a
Supabase second-factor-verified (AAL2) session. Do not share the setup key, code,
tokens, or a screenshot. Leave unsupported or interrupted factors for reviewed
recovery; do not remove an existing factor to make setup work.

## 4. Provision only the storage you need

The following SQL files are **review material, not installed migrations**.
They were not applied by this handoff. The operator must separately approve the
exact target, turn the reviewed SQL into migrations using that project's
workflow, and verify access with authorized disposable accounts/data. Do not
paste all three files into a shared project, broaden grants, or turn a feature
on just because a table is visible.

| Need | Order and boundary |
|---|---|
| **Account drafts** at `/studio/account` | Start with [AC-037 project ownership SQL](evidence/AC-037/PROJECT-OWNERSHIP.review.sql) and its [access checklist](evidence/AC-037/ACCOUNT-PROJECT-PREPARATION.md). An owner AAL2 token plus the publishable key, limited column grants and row-level security are required; no service secret for projects. Verify database-level owner access, denial for different or unauthenticated users, stale revision rejection, and no direct DELETE. Only then opt into the isolated workspace check with `AFTERCUT_ACCOUNT_PROJECTS_PREVIEW=owner-local-v1`; leave it off outside that qualified setup. Saves topic, format and language only. |
| **Guest copy**, optional | After account drafts, review the [AC-039 uniqueness SQL](evidence/AC-039/IMPORT-UNIQUENESS.review.sql) and verify the exact uniqueness rule. For an approved isolated copy check, opt in separately with `AFTERCUT_GUEST_IMPORT_PREVIEW=reviewed-copy-v1`; leave it off unless duplicate/conflicting copies and unchanged guest originals are confirmed. Sign-in never copies guest drafts. |
| **Save provider keys**, independent of drafts | After sign-in qualification, [review the separate vault SQL](evidence/credential-vault/NOT-APPLIED.sql) and its [private operator settings](evidence/credential-vault/README.md#operator-only-gate). Provision only the dedicated vault schema with no browser-role grants. The narrowly used but privileged same-project Supabase service secret, encryption key ring and fingerprint key are server-only operator settings. After ownership and browser-role denial checks, opt in for isolated acceptance only with `AFTERCUT_CREDENTIAL_VAULT=owner-preview-v1` and reviewed provider IDs. Leave it off unless the encrypted key lifecycle is verified. Do not use the vault secret for project CRUD. A row in Settings means **saved**, not verified live access. |

After changing flags, restart the dedicated runner and check only the feature you
qualified. Account drafts and the key vault are independent: neither enables AI
traffic. Account drafts do not save generated kits, artwork or private source
files. Do not enable cloud asset upload, deletion, publishing or Relay from here.

## 5. Qualify one host/model before using real generation

Choose just one pair from the [account provider guide](BYOK-OWNER-PREVIEW.MD)
and [adapter evidence](evidence/providers/MULTI-PROVIDER-QUICK.MD). The configured
runner can consider Groq `openai/gpt-oss-20b`, Google Gemini
`gemini-3.8-flash` or OpenRouter `openai/gpt-oss-20b:free` only with the
matching owner grant. The exact model, key binding, account-specific zero-charge
eligibility and data terms must be verified; OpenRouter additionally requires
the exact approved free route and matching receipt. xAI/Grok is not eligible for
this no-charge dispatch. Direct OpenAI, Anthropic, NVIDIA and Custom are not
active connectors. A catalog row, a saved key, a displayed logo or a `:free`
suffix is not qualification.

The provider guide specifies the private Linux-home qualification record, short
expiry and byte/token/deadline caps for `AFTERCUT_BYOK_PREVIEW=owner-local`.
Keep the profile and its key/evidence bindings private, outside Git. Do not
put the provider key in `.env.local`. An independently authorized live
qualification is the owner’s job, not a Studio example or automatic test.
With an active owner grant, open `/studio/generate`, choose **Check account access**,
select the exact granted pair and use the key saved in Settings or explicitly
use the one-request key option. Review the fields being sent and consent to
one request with a non-sensitive public topic. This sends only topic, format
and language, not guest assets. The local cap reserves one attempt per owner
per UTC day across all qualified pairs, including ambiguous failures. Do not
clear the marker files to retry. Inspect account usage and costs before
considering any later attempt. There is no sample, automatic retry, paid route
or provider fallback in account generation.

## Stop if a gate is missing

If login, MFA, storage or generation is unavailable, leave the missing gate
off and use Guest Studio for offline work. Use **Sign out of this browser** at `/login` when done, then press Ctrl+C
to stop the runner. To close a feature on later runs, remove its operator flag. A timed-out write
does not prove nothing was saved: recheck the owned view before repeating it.
Removing a key in Settings does not revoke it at the provider. Do not reset
budgets, drop tables, delete guest originals or assume backups remove secrets.

Record the revision, the action and the actual outcome after the owner verifies
it. Keep private drafts, codes, keys, digests, owner IDs and provider payloads
out of evidence. No local check in this guide satisfies
[AC-017](../tickets/AC-017-verify-the-live-p0-submission.md) or
[AC-057](../tickets/AC-057-accept-the-core-release-on-a-verified-deployment.md).
Hosted HTTPS auth, real managed guest generation, private-asset retention,
integrated live checks, deployed reviewer URL and the recording still have
separate gates.
