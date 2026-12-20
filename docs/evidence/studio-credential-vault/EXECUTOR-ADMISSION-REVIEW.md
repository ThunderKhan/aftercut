# Ordinary Studio BYOK executor and admission: not applied

These additive review artifacts require the disconnected writer baseline in
`docs/evidence/studio-credential-vault/NOT-APPLIED.sql`. No credentials,
production changes, provider dispatch, or approved hosted migration are included.
SQL proof uses a disposable in-memory Postgres and fictitious byte shapes.

- The executor is a NOLOGIN, NOBYPASSRLS role with column-level SELECT only on
  the ordinary credentials table. FORCE RLS takes an exact canonical account UUID,
  provider and credential version and rejects a tombstone, missing or bad context.
  No grants to the writer role, existing owner schema, browser roles, or legacy
  service role are added. The actor must be freshly authenticated by the server.
- A receipt records account UUID, provider, active version, DB-assigned UTC date,
  and server-issued 64 lowercase hex grant ID. No application role can change, refund, delete,
  backdate, or truncate it. Its primary key admits one request per account
  per UTC day (independent of provider and credential version), and its grant ID is globally
  unique. The executor can insert scoped rows and return only the grant ID.
  The row is not removed when a credential is removed. The account UUID is
  pseudonymous metadata; define data retention and account-deletion handling
  operationally before approval. Purging history must not allow a still-valid
  grant to replay.
- Provision a separate TLS-authenticated app login in the *approved database*
  after qualification, with membership only in the executor role, and provision
  the writer via a different login. Neither may inherit project admin, service,
  actual table ownership, or the other role. Give no browser/API access,
  database proxy, table-definition privileges, or ability to switch either
  connection to additional roles. The private schema must not be exposed to
  the Data API. No login or login-grant instructions are executable here.
- Use fixed parameterized SQL with transaction-local `pg_catalog.set_config`
  for all three selectors from a freshly revalidated, eligible actor and a
  trusted server grant. Do not use account, provider, revision, or grant values
  supplied unvalidated by the client. The executor's access to different tuples
  is intentionally possible only inside the trusted server adapter; these GUCs
  do not authenticate callers. Check the expected exact pair/version again
  in typed SQL to use the credential primary key. Confirm pooled rollback,
  transaction reset, and canonicalization against the actual TLS endpoint.
- An executor transaction must serialize with writer save/replace/remove using
  the same transaction-scoped lock for the account/provider, then read the exact
  active credential and reserve with `INSERT ... ON CONFLICT DO NOTHING
  RETURNING grant_id` (no conflict target or retry). Only one exact matching
  receipt and a known-successful COMMIT may precede dispatch. No network inside
  this transaction; no dispatch after uncertainty, no stale fallback or refund,
  and a prior admitted request may proceed after removal. A database role grant
  does not provide this lock. Ensure READ COMMITTED statement sequencing so the
  lock is acquired before reading fresh state. Do not add executor UPDATE to
  lock credential rows. This file provides no shared guest quota or provider
  budget guarantee; verify both where applicable before enabling dispatch.

Primary references: [PostgreSQL 17 RLS](https://www.postgresql.org/docs/17/ddl-rowsecurity.html),
[INSERT privileges](https://www.postgresql.org/docs/17/sql-insert.html),
[statement timestamp](https://www.postgresql.org/docs/17/functions-datetime.html#FUNCTIONS-DATETIME-CURRENT),
[Supabase SSL enforcement](https://supabase.com/docs/guides/platform/ssl-enforcement).
