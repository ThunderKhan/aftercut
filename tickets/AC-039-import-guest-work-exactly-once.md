# AC-039 — Import guest work exactly once

- Status: OPEN
- Priority: P2
- Owner: Unassigned
- Blocked by: [AC-037](AC-037-save-projects-under-session-ownership.md) (cloud writes)
- Shared write scope: POST /api/import, mapping and import settings
- Source: [13.ROADMAP.MD](../docs/13.ROADMAP.MD) T08, [03.PRD.MD](../docs/03.PRD.MD) R09, R10, [04.TRD.MD](../docs/04.TRD.MD), [05.UI-UX.MD](../docs/05.UI-UX.MD), [10.CONTRACTS.MD](../docs/10.CONTRACTS.MD), [12.SECURITY.MD](../docs/12.SECURITY.MD)

## Outcome

Let users inspect and explicitly import local projects into their verified account. Scope idempotency to the owner, preserve local originals through confirmation and report partial or unsupported content.

## Scope

**Boundary** — POST /api/import, mapping and import settings. Confirm paths and coordinate overlapping writes before editing.

**Out of scope** — Background sync or implicit destructive migration.

## Acceptance and evidence

- [ ] Submit the same import twice, concurrently and after an interrupted response. Confirm exactly one cloud project and the intact local source with explicit reconciliation.
- [ ] Reject malformed or foreign references. A second user cannot claim a prior mapping. Cancellation and partial failure do not delete local work.
- [ ] Verify the owning contracts and run applicable lint, type, test, build and secret checks. For visible changes check keyboard, focus, phone layout and reduced motion.

Evidence plan: Idempotency fixtures, concurrency trace and owner isolation matrix. Link redacted artifacts from the AC-039 PR below. Record commands or steps, inputs, tested SHA and expected versus actual behavior. Distinguish fixtures from live results. Any failed criterion or missing live prerequisite prevents acceptance.

## Execution record

The [AC-039 import preparation](../docs/evidence/AC-039/IMPORT-PREPARATION.MD)
records the offline contract and newly staged gated guest review. The source
adds explicit metadata-only copying via the verified account transport; the
default remains closed and current runtime gates are not accepted.

- Owner and branch: `ac/AC-039-reviewed-guest-copy` (isolated source slice)
- Base and tested revisions: `a4be4dd663d4a1fae3ed8470837a3b444e160331`; no tested revision
- PR and artifacts: No PR; source and evidence only
- Checks: NOT RUN — no import, auth, SQL, provider calls or deployment performed.
- Limitations and outstanding blockers: AC-037 owner/RLS proof and the duplicate, concurrent, lost receipt, source revision, and owner-change checks above.
- Review and acceptance: Pending
- Handoff: Verify the merged behavior and explicitly configured local gate before releasing dependents.

[Ticket rules](TICKET-RULES.md)
