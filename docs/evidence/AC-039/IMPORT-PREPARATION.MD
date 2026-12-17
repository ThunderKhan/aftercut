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
