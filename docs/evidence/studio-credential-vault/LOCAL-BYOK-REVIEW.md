# Ordinary Studio BYOK: one-route local review

**Review code only.** `src/server/credentials/studio-byok-review.ts` is an unmounted request-handler factory. It has no feature switch, vendor HTTP client, database connection, or fallback to the proprietor/guest flows. The normal Studio picker and Settings remain disabled for ordinary accounts. Neither hosted availability nor a real key test is claimed.

## What this proves

The review covers one named pair, Groq `openai/gpt-oss-20b`, for a verified ordinary Studio session. Listing exposes redacted, actor-scoped credential status. Saving uses the existing seal and an expected-version write; deleting makes a new tombstone. “Stored, not verified” does not give a model grant. Exact-model readiness runs separately, with no brief, and binds a short-lived, one-use dispatch grant to the project/account/session, current form stamp, and saved key revision. The send validates the explicit consent, selected pair, public-only input, and actual result identity; an error consumes the grant without retry or fallback.

The request tests use real Next request/response handling and the existing ordinary Supabase actor verifier, with mocked Supabase facts and two fictional accounts. A separate synthetic dispatcher opens the fixture envelope and returns validated fixture output only inside the test. Other-account and other-session attempts, stale revisions, guest/owner-only cookies, pending MFA, origin mismatches, private fields, multiple sends and invalid responses are rejected. The in-process locks and token maps are for a single isolated review process; they are not a distributed quota or durable issuance/replay implementation.

Run `npm test -- tests/studio-vault-review.test.ts`. No environment variables or credentials need setting for the fixture tests. Nothing issues to a live service.

## Exact blocker and shortest next steps

The reviewed PostgreSQL writer in `NOT-APPLIED.sql` intentionally cannot select nonce, ciphertext or tag. Do **not** broaden that role or put the Supabase service role in Studio. A separately approved executor must use its own server-only TLS connection and a private, non-exposed reader granting read access only to the exact authorized account, provider, and saved revision. Prove no browser, proprietor, or cross-account permissions; reset transaction-local scope across pool reuse; bind authorization to the existing envelope AAD; and define durable reservation/replay and revocation behavior before any hosted dispatch. Hosted origin and keyring setup remain separate approvals.

Treat the reader contract as separate from the existing writer contract:

| Boundary | Required proof before enabling real saved keys |
| --- | --- |
| Reader identity | Separate non-login, non-owner, no-RLS-bypass role; only the server executor assumes it. No grant to the writer, browser roles, service role, or proprietor vault. |
| Exact selection | Parameterized fixed read filters by verified account UUID, fixed provider, expected version, and nonremoved record. The transaction-local RLS context must enforce the same account/provider/revision. |
| Concurrent edits | A durable single-use admission ties the session, exact model and key revision together; revoke stale revisions after a replace/delete, and never send twice on retries or timeouts. Test simultaneous replacement and dispatch before approval. |
| Material and budget | Open the envelope only inside that executor with the existing authenticated project/account/provider/version binding. Do not return keys, startup secrets, or provider response bodies containing a key. Check exact-account eligibility and budget independently of key storage. |
| Fail-closed rollout | Prove denied cross-tenant reads, no writer reads of envelope bytes, role/rule rollback, cleared transaction settings on pool reuse, and audited isolation on the deployment target before mounting a route. |

For the shortest **real local** check, qualify the current localhost ordinary session and explicitly authorize one exact-account request to the named model with fictional public input, a verified zero-charge allowance, and an isolated provider key. A separately reviewed one-time, no-storage lane could verify that provider interaction without a database migration; it would not verify saved keys. Testing the actual **saved-key** path needs the separately approved isolated writer/reader setup and keyring first, followed by the single approved mock-free dispatch. Do not turn on the owner mode, use a real Studio brief, paste a credential into chat, or take a successful synthetic test to mean the provider is ready.
