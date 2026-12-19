# Owner setup for real Quick generation

The account Studio route is /studio/generate. It does not use templates, guest project data, managed credentials, or a fallback provider. This source path is **disabled by default**, and normal app startup cannot enable it. The local account owner is responsible for setting up the provider and authorizing the live request. No inference, Google sign-in, billing check or browser flow for this app path was performed in development.

## Using Studio

- Open **Studio → Settings** (`/settings`) to inspect account key storage. If storage is configured for your account and provider, add or replace a key there. Remove deletes the saved copy, not the upstream credential. A fingerprint confirms which record was saved, **not** provider access. Never put a provider key into an environment variable, brief or URL.
- On **Studio** (`/studio`), use the composer arrow to open local draft saving or check account access. Back in the composer, choose an eligible model, review the exact provider and model, edit the public topic, format and language, and use **Send** once to approve those fields. The private brief, images and text files stay local. Saving a local draft remains a separate action.
- Open **Account generation** (`/studio/generate`) to use the separate form with its explicit approval checkbox. The catalog distinguishes the host from the model developer. Only the authorized model rows can be selected. **Check account access** reads account and key metadata, not model output. After changing a key, use **Refresh account access** to refresh the account and record version. Choose one host and model for this request; there is no hidden saved model preference.
- For a selected pair, use the saved key or explicitly enter an approved one-request key. The saved key stays on the server. A changed account, withdrawn grant or replaced key requires another access check; there is no silent substitution. Send only a public topic, format and language. Review the provider’s current costs, quota and data terms before consenting. An attempt can consume the day's allowance even if it fails.
- Normal app startup shows the catalog but no key input for unconfigured services. No end user should have to edit environment files. Server-side account, qualification and vault setup is separate and requires operator access. [Saved-key operator guide](evidence/credential-vault/README.md) and [provider requirements](evidence/providers/MULTI-PROVIDER-QUICK.MD).

## Qualify and configure the owner preview

1. Use Node 24.24.0 and the pinned npm from [the local setup guide](LOCAL-PREVIEW.MD). The dedicated runner supports Linux or WSL because it checks private POSIX file permissions. Use one verified machine, one checkout, one private local runner and no tunnel, LAN listener or reverse proxy. Keep other previews off port 3002. Use a browser on that same loopback host. If Windows networking does not appear as loopback to WSL, use a browser in Linux/WSL rather than weakening the guard. Native Windows can show the disabled Studio, not activate the provider runner.
2. Follow the Google setup conditions in [auth preparation](evidence/AC-035/AUTH-PREPARATION.MD). Use the project owner's dedicated Supabase account, a configured Google OAuth provider and the exact approved local callback. Do not reuse keys or mutate unrelated projects. The account itself must be permanent and confirmed, and any enrolled MFA must be satisfied. The current email preparation is not a supported setup shortcut.
3. For the original Groq path, confirm directly in the Groq console: the actual eligible Free organization, no billing or automatic upgrade, model access, strict structured output, sufficient remaining app plus upstream request and token limits, and acceptable data terms. Review [Groq's model](https://console.groq.com/docs/model/openai/gpt-oss-20b), [structured outputs](https://console.groq.com/docs/structured-outputs), [API reference](https://console.groq.com/docs/api-reference), [rate limits](https://console.groq.com/docs/rate-limits) and [data controls](https://console.groq.com/docs/your-data). A key, a provider listing, or these public limit tables do not prove your account is eligible. Only the owner may run the separate [bounded AC-003 qualification](evidence/AC-003/README.md); no qualification/example control is provided in the app.
4. For Groq, reconcile successful provider evidence with the exact application contract in `src/server/byok/groq.ts`: direct non-streaming Groq Chat Completions, `openai/gpt-oss-20b`, the pinned strict schema, low reasoning without returned reasoning text, no tool use, one response, one attempt. Check effective UTF-8 request and reply caps, prompt/output/combined token limits (including response formatting and chat framing), deadline, remaining minute/day capacity and real billing. The app's length checks and framing margin are not provider metering. If the operator cannot verify the budget or actual eligibility, leave it off.
5. Use a directory named `.aftercut-byok` in your home directory, **outside the checkout**. Create it with mode `700`. Add two regular files with mode `600`: `qualification.md` with only the redacted owner qualification record, and `owner-profile.json` with the fields below. Use the same directory for every approved run. Never commit, share, or clear it to repeat a request. A SHA-256 value binds the app to the reviewed local document; it cannot certify external claims.
6. Enable `AFTERCUT_BYOK_PREVIEW=owner-local` in the ignored local environment, alongside the [existing auth settings](evidence/AC-035/AUTH-PREPARATION.MD). Do not set the runner's process marker yourself. Start the dedicated loopback server:

   ```sh
   npm ci
   NEXT_TELEMETRY_DISABLED=1 node scripts/byok-local.mjs
   ```

   Open **http://localhost:3002/studio/generate**. If **Check account access** does not appear, review the local runner, operator profile and auth setup first. Once it appears, use it, sign in if needed, and recheck. Only a valid owner profile and confirmed authorized account can open the key field. No inference call is made by checking access. For the original Groq path, select Groq / GPT-OSS 20B, choose the key source, review which draft fields are shared, consent once and choose **Generate with Groq**. No automatic retry, repair, streaming, guest output, or paid fallback.

## Original Groq profile fields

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

## Multiple hosts: account-quick-v2 profile

Use the same two private files, permission checks and evidence rules. This is **not** an automatic upgrade from the original profile. An operator must verify each exact host, key, wire format, data controls and no-charge account before issuing a grant. See [the adapter evidence](evidence/providers/MULTI-PROVIDER-QUICK.MD). A catalog listing, an API key and an advertised free variant cannot prove eligibility. If any requirement is not established, do not include that grant.

- Top-level fields only: `version` set to `account-quick-v2`, the same `ownerId`, `accountEvidence`, `qualificationEvidence`, `expiresAt` as above, and a `grants` array of one to three grants. No duplicate provider. The reviewed evidence must cover all grants.
- Each grant contains `selection` with exact `provider` and `model`, `costPolicy` set to `verified-no-charge`, its own `keyFingerprint`, and the same six byte/token/deadline limit fields from the table. Supported pairs: `groq` / `openai/gpt-oss-20b`, `google` / `gemini-3.8-flash`, `openrouter` / `openai/gpt-oss-20b:free`. No implicit switch between providers or keys.
- Only OpenRouter also requires `openRouter`: an exact approved provider slug `endpoint` (not a URL), the exact response provider name `reportedProvider`, and verified `sharedFreeRoutingOnly: true`. Verify no upstream BYOK, plugins, presets, paid routing or hidden defaults; require exact zero-cost receipts. A mismatch discards the response, not the upstream attempt.
- Priced xAI / Grok is distinct from Groq and cannot dispatch. OpenAI, Anthropic, NVIDIA and Custom are not live hosts in this source. There are no arbitrary endpoint, proxy or model inputs.

## Shared protections

One-request keys are not saved. Saved credentials require the separately provisioned vault; the generation form sends only a session stamp and version when using a saved key. The approval profile binds the submitted key to the expected digest, and remote auth binds the caller to the configured permanent user. Browser and server memory cannot promise physical zeroization. With local runner and file controls intact, an exclusive durable marker limits total dispatch across providers and both profile formats to one per configured owner per UTC day, even on request races, timeout or restarts. The cap cannot coordinate multiple machines, reserve upstream quota, or certify your billing tier. Do not change machines or clear marker files to repeat an attempt. If a request fails or times out, check the provider account: stopping the local request is not proof the provider stopped processing.

## What to verify when the owner is ready

First confirm the unavailable state with no profile and a wrong user or missing auth, with no key input and no provider call. On a valid configured profile, use a short non-sensitive real topic you intend to submit. Observe the actual returned model and result. The original brief stays attached to this response. Open a separate draft if you want to change the brief. Review and edit the selected title, description, hashtags and tags before approval; copy or download that revision before closing the tab. Check that edits clear approval and downloads contain only the public fields. If a real response fails or is unusable, the UI should explain that and provide no sample. Confirm provider usage/billing and record only redacted evidence. Never use real secrets or private project inputs as test fixtures. Do not try rejected cases by spending an already reserved profile again.

This does not qualify production hosting, managed inference, Deep generation, the saved-key vault, account persistence, cloud snapshots, or per-project quotas. The form creates a transient account-owned draft; drafts never cross into guest storage, and no private context, artwork, sources, credits or reference links are sent automatically. Existing AC-003, AC-009, AC-011, AC-042 and AC-044 gates remain open until verified.
