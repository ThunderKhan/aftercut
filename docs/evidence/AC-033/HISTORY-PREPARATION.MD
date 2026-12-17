# Release history: narrow contract preparation

Base: `7d5b2248d81e1167d47764f4ebbf714b629b114a`. This does not create real history, backfill records, change retention, open an account route, or accept AC-032 through AC-034.

## Existing boundaries

- The [guest store](../../../src/browser/guest-project-store.ts) compares the project input and editorial revisions inside local transactions. It reads the previous saved kit when inputs change and asks before replacing that row. This is a recovery safeguard, **not** an immutable lineage.
- The [closed account repository](../../../src/server/projects/repository.ts) compares revisions for topic, format and language. An opaque revision UUID is a concurrency precondition; the route stores no editorial snapshots, kit approval, private files or history. [Guest import](../AC-039/IMPORT-PREPARATION.MD) does not copy history.
- [AC-032](../../../tickets/AC-032-edit-a-safe-tiptap-description.md) still owes the versioned rich-text format and compatible reader. [AC-033](../../../tickets/AC-033-preserve-immutable-release-history.md) implements durable lineage later; [AC-034](../../../tickets/AC-034-compare-releases-and-fork-the-chosen-version.md) owns the diff, new project fork and privacy proof.

## Pure validation of repository-supplied records

[Release history preparation](../../../src/services/release-history.ts) accepts only strict V1 editorial data and a bounded contiguous chain from the owning adapter. It binds session/local namespace, project, exact input/kit, actual generation identity and current editorial head. A selected record must be an ancestor in that witnessed chain, not just an old project UUID. Restoration only proposes a new child of the actual current head; the old records and provenance are untouched and the restored content is always unapproved. If the input/generation changed, the contract refuses restore rather than rebinding old content. There is no public output from historical or changed heads. Only the current approved snapshot can cross the existing `approvedPublicKit` projection.

The proof cap bounds one supplied ancestry check, not the future storage count or retention window. No original files, source context, media handles, credentials, publication/Relay consent or private source metadata are carried in an entry. Editable release fields are still the owner's draft text; they are not a guarantee that humans didn't paste sensitive material. Do not expose the pure restore proposal as a public payload.

## Integration and evidence still owed

1. After trusted versioned content lands, author a compatible successor reader; don't invent retired rows that were never stored or assign historical approval to today's input. File/asset retention and deletion are separate from snapshots, with [AC-038](../../../tickets/AC-038-enforce-private-asset-retention.md) and account deletion scope.
2. Have the owning browser store or verified account server derive scope, read the chain and reserve a new ID. Append exactly once and advance head atomically after comparing owner, project, input, kit and head. Keep immutable old bytes. The unique ID/ancestry and transaction are storage invariants; neither TypeScript nor this module substitutes for RLS. An ambiguous write needs reconciliation, not automatic replay.
3. Reapprove only against current requirements after restore. Exports should re-read the owned current head before projecting it; do not export historical versions directly. Preserve rollback and deletion guarantees across project/account cleanup. Forks require an explicit isolated new ID and fresh approval after the committed lineage exists; no authorization, private media access or source secrets may carry over.
4. Later prove A → B → restore A as C with exact old bytes, stale/foreign/invalid denial, conflict/cancel recovery, current-only export parity and account/local ownership separately. No browser, storage, network/provider or runtime checks were run for this preparation.

Repository guidance applied: `implement`, `verification-before-completion`, `codebase-design` and `sharp-edges`. Source/static checks do not clear any acceptance box.
