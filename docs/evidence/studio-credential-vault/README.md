# Ordinary Studio credential storage: disconnected review proof

**Not enabled.** This review does not add a route or a Settings form, change the
owner-only vault, deploy SQL, read or create real keys, or send any provider
traffic. A stored key would not mean the provider or a model is verified.
AC-042, AC-044 and AC-045 are not accepted by this work.

## Proposed boundary

- Verify the ordinary Studio cookie against the exact Supabase project on each
  request. Validate Supabase's authoritative user, signed authenticated claim,
  matching subject, issuer, expiry and session UUID. Initially require a single
  confirmed identity. A verified Google identity or confirmed email/password
  identity is eligible only in its existing Studio mode; guests, owner-only
  cookies, pending MFA and unqualified or linked identities are not. AAL1 is
  allowed only when the account has no verified factor; other sessions require
  AAL2. The internal actor expires promptly and cannot become an owner actor.
- Encrypt before storage with standard AES-256-GCM and a fresh automatic nonce
  under a **separate deployment-managed keyring**. Bind the envelope to its
  project, account UUID, provider, row revision and key version. Never reuse
  owner-vault key material. No decryption or provider dispatch is implemented.
- Use a private, non-Data-API schema and a dedicated PostgreSQL membership role
  without RLS bypass. Clients, the existing owner vault’s service role, and
  ordinary browser DB roles receive no grants. The ordinary writer cannot
  read its own sealed bytes, or the existing owner vault. Application reads
  map exact owned rows to only provider, optimistic version and
  stored-but-not-verified / removed status. An unexpected row fails the whole
  request; identifiers, material, fingerprints and internal exceptions are
  never returned.
- A future server route must accept only enumerated provider and bounded
  not-logged body, never use a caller-supplied account ID, and bind optimistic
  lifecycle writes to an opaque same-account **and same-session** form stamp.
  Derive the owner from the fresh internal actor. Use a parameterized,
  transaction-local `set_config('aftercut.studio_vault_account', $1, true)`
  and **only fixed queries** on that connection. The setting is intentionally
  only trusted between the server and its private database role: never
  expose the role, a SQL proxy, its login, or its assignment to browser roles.
  A missing scope denies everything. Verify transaction cleanup and rollback
  before a pool connection can be reused.
- Initial save inserts only the verified account/provider pair at version 1.
  Replace and remove use an atomic expected-version predicate and report a
  generic stale result if no owned row matches; do not retry a timed-out write.
  Removal writes a version tombstone and nulls all sealed fields in the same
  update. It does not revoke the key at the provider or erase existing backups.

## What to run locally

For [NOT-APPLIED.sql](NOT-APPLIED.sql) and [PROOF.sql](PROOF.sql), use a fresh,
disconnected PostgreSQL database with NOLOGIN fixtures `anon`,
`authenticated`, `service_role`; make the latter BYPASSRLS as on Supabase.
Create synthetic `auth.users(id uuid primary key)` with fixture IDs ending in
`0001` and `0002` from the proof. Also create an illustrative separate
`aftercut_vault.credentials_v1` table accessible to the mock service role, not
the ordinary writer. Run the review SQL and proof with stop-on-error. The SQL
checks role and column permissions, owner/auth-table separation, no-envelope
reads, cross-user probes, revision rejection, replacement, removal and
transaction-scope clearing. None of the fixtures contain real credentials.

`npm test -- tests/studio-vault-review.test.ts` checks the dormant server-only
actor, redaction and authenticated encryption primitives with an intercepted
Auth client and throwaway key. It does not verify any hosted endpoint, actual
database grants, production behavior or provider eligibility.

## Exact remaining activation gates

1. Approve and verify the actual HTTPS app origin and session cookie policy.
   At the reviewed revision ordinary Studio auth is still loopback-only.
   No hosted credential route should be wired to the development flags.
2. In the exact approved project, review actual RLS, memberships and default
   grants. Provision a narrow TLS-verified server pool connection allowed to
   assume only the vault writer. Confirm there is no direct Data API exposure
   or privilege to the existing proprietor data. Do not reuse a service
   secret or a project administration/database owner connection. No such
   role, secret, or pool was set up here.
3. Approve and securely import a separate credential keyring and session-stamp
   key. Keep both out of Git, logs and browser visibility. Qualify retained key
   versions and rotation before enabling writes. Wire the proven database
   operations and no-store response only after the target, least-privilege
   credentials, rollback, and A/B tests on that specific deployment pass.
4. Only then expose Settings actions. Leave live verification and model
   routing off until exact provider/route, cost limits, confirmation, data
   retention and quota evidence are separately approved and verified.

References: [PostgreSQL roles in Supabase](https://supabase.com/docs/guides/database/postgres/roles),
[Supabase RLS](https://supabase.com/docs/guides/database/postgres/row-level-security),
[Data API access](https://supabase.com/docs/guides/api/securing-your-api),
[transaction pooling](https://supabase.com/docs/guides/database/connecting-to-postgres).
