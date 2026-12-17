# Owner setup for real Quick generation

The account Studio route is /studio/generate. It does not use templates, guest project data, managed credentials, or a fallback provider. This source path is **disabled by default**, and normal app startup cannot enable it. The local account owner is responsible for setting up the provider and authorizing the live request. No inference, Google sign-in, billing check or browser flow for this app path was performed in development.

## Qualify and configure the owner preview

1. Use Node 24.24.0 and the pinned npm from [the local setup guide](LOCAL-PREVIEW.MD). The dedicated runner supports Linux or WSL because it checks private POSIX file permissions. Use one verified machine, one checkout, one private local runner and no tunnel, LAN listener or reverse proxy. Keep other previews off port 3002. Use a browser on that same loopback host. If Windows networking does not appear as loopback to WSL, use a browser in Linux/WSL rather than weakening the guard. Native Windows can show the disabled Studio, not activate the provider runner.
2. Follow the Google setup conditions in [auth preparation](evidence/AC-035/AUTH-PREPARATION.MD). Use the project owner's dedicated Supabase account, a configured Google OAuth provider and the exact approved local callback. Do not reuse keys or mutate unrelated projects. The account itself must be permanent and confirmed, and any enrolled MFA must be satisfied. The current email preparation is not a supported setup shortcut.
3. Confirm directly in the Groq console: the actual eligible Free organization, no billing or automatic upgrade, model access, strict structured output, sufficient remaining app plus upstream request and token limits, and acceptable data terms. Review [Groq's model](https://console.groq.com/docs/model/openai/gpt-oss-20b), [structured outputs](https://console.groq.com/docs/structured-outputs), [API reference](https://console.groq.com/docs/api-reference), [rate limits](https://console.groq.com/docs/rate-limits) and [data controls](https://console.groq.com/docs/your-data). A key, a provider listing, or these public limit tables do not prove your account is eligible. Only the owner may run the separate [bounded AC-003 qualification](evidence/AC-003/README.md); no qualification/example control is provided in the app.
4. Reconcile successful provider evidence with the exact application contract in `src/server/byok/groq.ts`: direct non-streaming Groq Chat Completions, `openai/gpt-oss-20b`, the pinned strict schema, low reasoning without returned reasoning text, no tool use, one response, one attempt. Check effective UTF-8 request and reply caps, prompt/output/combined token limits (including response formatting and chat framing), deadline, remaining minute/day capacity and real billing. The app's length checks and framing margin are not provider metering. If the operator cannot verify the budget or actual eligibility, leave it off.
5. Use a directory named `.aftercut-byok` in your home directory, **outside the checkout**. Create it with mode `700`. Add two regular files with mode `600`: `qualification.md` with only the redacted owner qualification record, and `owner-profile.json` with the fields below. Use the same directory for every approved run. Never commit, share, or clear it to repeat a request. A SHA-256 value binds the app to the reviewed local document; it cannot certify external claims.
6. Enable `AFTERCUT_BYOK_PREVIEW=owner-local` in the ignored local environment, alongside the [existing auth settings](evidence/AC-035/AUTH-PREPARATION.MD). Do not set the runner's process marker yourself. Start the dedicated loopback server:

   ```sh
   npm ci
   NEXT_TELEMETRY_DISABLED=1 node scripts/byok-local.mjs
   ```

   Open **http://localhost:3002/studio/generate**. If **Check account access** does not appear, review the local runner, operator profile and auth setup first. Once it appears, use it, sign in if needed, and recheck. Only a valid owner profile and confirmed authorized account can open the key field. No call to Groq is made by checking access. When ready, enter your key in the masked field, review which draft fields are shared, consent once and choose **Generate with Groq**. No automatic retry, repair, streaming, guest output, or paid fallback.

## Profile fields

| Field | Required value |
|---|---|
| `version` | `groq-quick-v1` |
| `accountEvidence` | `verified-free-user-owned`, only if actually verified for the key and account |
| `model` | `openai/gpt-oss-20b` |
| `ownerId` | The confirmed Supabase user UUID for this project's authorized account |
| `keyFingerprint` | Lowercase SHA-256 hex of the exact key. Compute privately with hidden input and no shell-history entry. Never put the raw key in the profile, environment, source, URL, chat, diagnostic output or GitHub. |
| `qualificationEvidence` | Lowercase SHA-256 hex of the local redacted `qualification.md` file |
| `expiresAt` | UTC ISO 8601 timestamp, on the current UTC day and no more than 60 minutes away; recheck provider allowance/terms before issuing a profile |
| `maxProviderBytes`, `maxPromptTokens`, `maxCompletionTokens`, `maxCombinedTokens`, `maxResponseBytes`, `deadlineMs` | Positive integers based on actual qualification; upper safety ceilings in source are 8,192 bytes, 6,144 prompt tokens, 2,048 completion tokens, 8,000 combined tokens, 65,536 reply bytes and 15,000 ms. Deadline must be at least 1,000 ms. Prompt plus completion caps must fit the combined cap. These are absolute code ceilings, not promised availability or verified provider limits. |

Only the mask input and one same-origin request temporarily carry the raw key. Aftercut doesn't persist a raw key. The approval profile binds the submitted key to the expected digest, and remote auth binds the caller to the configured permanent user. Browser and server memory cannot promise physical zeroization. With local runner and file controls intact, an exclusive durable marker limits Groq dispatch to one per configured owner per UTC day, even on request races, timeout or restarts. The cap cannot coordinate multiple machines, reserve Groq quota, or certify your billing tier. Do not change machines or clear marker files to repeat an attempt. If a request fails or times out, check the provider account: stopping the local request is not proof the provider stopped processing.

## What to verify when the owner is ready

First confirm the unavailable state with no profile and a wrong user or missing auth, with no key input and no provider call. On a valid configured profile, use a short non-sensitive real topic you intend to submit. Observe the actual returned model and result. The original brief stays attached to this response. Open a separate draft if you want to change the brief. Review and edit the selected title, description, hashtags and tags before approval; copy or download that revision before closing the tab. Check that edits clear approval and downloads contain only the public fields. If a real response fails or is unusable, the UI should explain that and provide no sample. Confirm provider usage/billing and record only redacted evidence. Never use real secrets or private project inputs as test fixtures. Do not try rejected cases by spending an already reserved profile again.

This does not qualify production hosting, managed inference, Deep generation, saved keys, account persistence, cloud snapshots, or per-project quotas. The form creates a transient account-owned draft; drafts never cross into guest storage, and no private context, artwork, sources, credits or reference links are sent automatically. Existing AC-003, AC-009, AC-011, AC-042 and AC-044 gates remain open until verified.
