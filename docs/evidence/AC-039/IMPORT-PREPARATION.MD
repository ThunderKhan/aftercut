# AC-039: guest import preparation, not cloud import

Scope: pure contract for proposal, explicit confirmation and receipt reconciliation.
Base: `8dd955cb2368f34ad0f3d1eeec820cf58b335305`. The actual cloud lane remains
blocked by AC-037: account-owned project writes, RLS and a verified account session.
The disabled auth preparation is not a protected account or Data API boundary.

## What to review

1. The browser caller reads a guest draft and active local owner from its owning
   store. A foreign/unavailable or malformed draft does not get a preview.
   This validates a host-provided namespace; it is not evidence that an opaque
   guest UUID proves ownership outside the browser.
2. Display the v1 parcel's topic, release type and language. The parcel carries
   source identity and input revision only as reconciliation metadata. It does
   not contain the local owner, cloud owner, secrets, source references, files,
   credits/links, preferences or any existing approval. The preview identifies
   optional categories it found and did not include. Local release kits,
   editorial drafts and snapshots are not read or copied by this contract.
3. Request an explicit copy action for the displayed source revision and verified
   destination. Before submitting, the caller must revalidate the actual session
   and re-read the owning local draft. A switched account, an anonymous account,
   invalid input or changed draft cannot proceed through this contract. Its
   return value is in-memory preparation, not proof of a server-side session.
4. After authorized execution is implemented, accept only strict receipts from
   that same account transport. An interrupted response remains unconfirmed.
   A different revision on an existing account-owned copy does not become a
   success for the reviewed revision. If the local draft moved on, a valid receipt
   acknowledges only the reviewed copy. No result deletes the local original.

## Boundary for the future server adapter

Verify owner and session on the server again, not from the body. Bind dispatch to
the same authenticated destination and reviewed consent at the execution boundary
so a browser account switch after preview cannot redirect the copy. A destination
precondition is not an authority source. Use strict v1 validation and explicit
same-origin/consent controls; no automatic upload on login, logout or refresh.

The durable identity is `(session owner, source project UUID)`, not just an opaque
UUID and not the revision: revisions describe payloads, not separate cloud copies.
Reserve the mapping and create the new cloud draft in one transaction with a
database-enforced unique constraint. A repeated or concurrent confirmed submission
must obtain the existing owned result, not overwrite it or create a second draft.
A different source revision should offer manual reconciliation instead of mutating
either copy. A lost response should use an explicit owned retry/reconciliation with
the same source identity and confirmed destination, not background sync.

AC-038/040 own any private file transfer, source-ID remapping, consent, intermediate
cleanup and retention. This parcel cannot carry media. AC-052 owns broader cross-store
history compatibility. Do not repurpose the review contract as their acceptance proof.

## Checks and outstanding proof

- Static TypeScript and whitespace checks on this source branch only.
- Unit, browser, live auth, hosted database, convergence and retention checks:
  **NOT RUN**. No SQL applied, credentials accessed, project enabled or data transferred.
- Later, verify repeat/concurrent submission, lost receipts, source edits after
  consent, account switch at dispatch, foreign mappings, unsupported revisions,
  and unchanged guest originals. Reconcile using fictional content in the
  specifically authorized target. Leave cloud import disabled until then.

A separately gated [account project and import adapter](../AC-037/ACCOUNT-PROJECT-PREPARATION.md) prepares the HTTP and RLS paths. It does not enable the UI, apply a schema or supply missing runtime evidence.

## Guest review route and gated transport

Source slice over `a4be4dd663d4a1fae3ed8470837a3b444e160331`, not runtime acceptance. Open a browser-owned
guest project, then **Review a copy for your account** to see the allowlisted topic,
format and language and the excluded private data. Checking the account is a
separate action. The browser does not send the draft until **Copy reviewed draft**
is pressed against a verified destination. Default configuration keeps this
unavailable. No copy happens on page load, login, refresh, or network retry.

- The existing readonly IndexedDB transaction checks the stored owner and row.
  Before dispatch the app rechecks the account stamp, reads source and current
  owner again, and compares exact metadata/omissions and input revision against
  the reviewed snapshot. Nothing writes or deletes the guest row.
- `GET /api/import` returns only readiness and an opaque account/session stamp
  after the existing loopback, development PID, AAL2, import pilot and owned
  schema gates. The stamp is a precondition, never authentication. Neither
  the readiness reply nor the client receipt exposes the raw account identity.
- `POST /api/import` validates a strict parcel and verifies that session again.
  It preserves the existing database-enforced uniqueness and conflict path.
  Only the selected source UUID and revision accompany the displayed topic,
  format and language. No kit, approval, credentials, or private inputs are
  accepted. No account or guest owner ID is sent in the request body.
- A strict receipt must match destination stamp, source UUID/revision and
  create/existing status. The browser verifies the account and reads the local
  draft again before showing an account link. A browser draft changed during
  a request cannot redefine the reviewed copy. A lost response, changed
  account, or ambiguous outcome does not retry, delete anything, or present a
  confirmed receipt. Cross-store atomicity is not promised.

No tests, build, SQL, authentication or provider calls, or deployment were run
for this slice. AC-037 owner/RLS evidence and AC-039 duplicate/concurrent/lost
response, account-switch, local-revision, browser accessibility and phone
checks remain open. The schema probe checks projection availability, not the
unique index by itself; the write still fails closed without its exact index.
