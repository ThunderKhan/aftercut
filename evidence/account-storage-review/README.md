# Aftercut cloud ownership SQL review packet

**Unapplied design source.** No project access changes, migration history, accounts,
secrets, tests, or deployment are included. Base: Aftercut Tempo main
`282ca6f8dcc804147971af08d9c5607ee565e172`. Review these files in order; they are
not timestamped CLI migrations and must not be copied into an active migration
directory or applied without approval and verification.

## AC-037: project ownership and concurrency

- `AC-037-project-ownership.review.sql` projects the current `Project` v1
  contract from `src/services/release-contract.ts`. Map the generated
  `id`, `revision`, `schema_version`, account `owner_id`, and UTC timestamps
  into the established contract, then validate with the contract schema on both
  request and readback. Nullable scalars map to absent optional fields. Never
  send account ownership, cloud IDs, timestamps, source IDs, or approval from
  an untrusted request. Cloud source pointers come from the owned asset/import
  lane later; nothing in IndexedDB is uploaded automatically.
- Read and write with the verified caller's JWT, never a service-role key.
  The account ID defaults to `auth.uid()`; no client has INSERT/UPDATE
  permission on owner, revision, ID, timestamps, or schema version. RLS
  guards both existing and resulting rows. An ordinary signed-in account
  is required, so a browser guest and a Supabase anonymous Auth identity are
  both denied. The table lists by owner and updated time.
- Update one owned ID using an explicit expected UUID. The non-privileged
  trigger compares against the locked old row, consumes the expected UUID and
  issues a new revision in the same write. A stale visible row is a typed
  conflict; an absent or inaccessible row is a generic not-found response.
  An adapter must explicitly project columns granted for read (no `select('*')`)
  and reject or sanitize arrays, links, model selections and content according
  to the current Zod contract. SQL size/shape caps are provisional defensive
  ceilings, not claims of hosted entitlement.
- The direct DELETE path is deliberately not granted. Implement the confirmed,
  revision-bound deletion operation after AC-038 cleanup is available. Do not
  add cascade deletion from `auth.users`: preserve the cleanup inventory, then
  remove rows/account through AC-046. Token revocation behavior beyond ordinary
  JWT validity needs its own review in that ticket.

## AC-038: asset metadata and private Storage

- `AC-038-private-assets.review.sql` attaches one asset to an existing
  `(project_id, owner_id)`, with an opaque generated
  `owner-id/project-id/asset-id` path. Keep the source filename and original
  artwork out of the object path. MIME and size restrict normalized PNG,
  TXT and SRT at the current AC-019/020 maxima, not by browser-supplied claims
  alone. A trusted application must still inspect dimensions/bytes/encoding,
  enforce consent and quota, and strip metadata before it marks an object ready.
- A permanent authenticated owner can read a ready object, if the Storage
  JWT owner and the owned metadata row match. Use authenticated download,
  never a public URL. Operation-aware RLS denies listing and signed URL
  issuance by ordinary clients (including sign-for-upload and sign-many).
  There is no signed URL broker until expiry and revocation implications have
  been verified. If the project is missing documented operation-aware
  helpers or uses different operation names, stop instead of falling back
  to broad SELECT. Do not enable object versioning with the assumed
  delete-after-analysis behavior.
- This draft deliberately denies ordinary direct Storage writes and leaves
  asset metadata mutations ungranted. A future uploader must bind the verified
  session, current project revision and consent to the server's reserved path,
  then verify how Storage stamps `owner_id` on that route. A service or
  Dashboard-created object without that owner does not pass the read policy;
  do not try to repair this by updating `storage.objects` in SQL.
- For actual removal, mark the metadata pending cleanup before touching bytes,
  making it unreadable through the normal account path. Retain the row as the
  retry inventory until Storage API removal is confirmed. Delete the metadata
  after confirmation and delete the project row only once all assets are
  reconciled. The FK restricts SQL parent deletion while the inventory exists.
  Never delete object metadata directly with SQL and never claim provider
  deletion or backup expiration based on a row disappearing. No cleanup
  worker or retention job is included here.

## Prerequisites and rollback

1. AC-035: verify Free terms, actual project eligibility, email delivery and
   redirect settings, recovery/deletion/backup limits, Storage operation-aware
   policy helpers, bucket privacy, limits, and policy overlap on the isolated
   authorized project. Project provisioning alone does none of this.
2. AC-036: validate both approved auth methods and identity mapping, expiry,
   sign-out, and denied anonymous/expired access. No implicit guest import.
3. AC-021 and AC-038: validate actual asset processing and cleanup workflow.
   Before acceptance, rehearse the add-only migrations and exercise A/B/anon
   ownership, stale compare, retained vs pending reads, direct signing/upload
   denial, object deletion/cleanup retry, and the app round trip with fictional
   data. **NOT RUN.** Audit that the private bucket remains private.
4. Create tracked files using the installed Supabase CLI's migration generator
   only when the migration lane is authorized. Keep RLS and grants together.
   To roll back after data exists, disable app wiring and revoke grants first;
   retain rows/objects and recover with an explicitly reviewed corrective
   migration, not a blanket table drop. Clean objects through Storage API only.
   No CLI migrations, remote DDL or runtime actions were performed here.

## Official references consulted

- [Supabase Changelog](https://supabase.com/changelog.md), including changes to
  default Data API grants and signed-token expiry.
- [Securing the Data API](https://supabase.com/docs/guides/api/securing-your-api)
  and [Row-Level Security](https://supabase.com/docs/guides/database/postgres/row-level-security).
- [Anonymous Auth users and JWT claims](https://supabase.com/docs/guides/auth/auth-anonymous).
- [Storage access control](https://supabase.com/docs/guides/storage/security/access-control),
  [operation names](https://supabase.com/docs/guides/storage/security/permissions),
  [private buckets](https://supabase.com/docs/guides/storage/buckets/fundamentals),
  and [why removal must use Storage API](https://supabase.com/docs/guides/storage/management/delete-objects).
- [PostgreSQL trigger permissions](https://www.postgresql.org/docs/current/sql-createtrigger.html)
  and [PostgREST custom conflict status](https://docs.postgrest.org/en/stable/references/errors.html).
