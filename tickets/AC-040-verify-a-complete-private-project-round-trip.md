# AC-040 — Verify a complete private project round trip

- Status: OPEN
- Priority: P2
- Owner: Unassigned
- Blocked by: [AC-038](AC-038-enforce-private-asset-retention.md) (private retained assets), [AC-039](AC-039-import-guest-work-exactly-once.md) (explicit import)
- Shared write scope: T08 import integration and retention reconciliation
- Source: [13.ROADMAP.MD](../docs/13.ROADMAP.MD) T08, [03.PRD.MD](../docs/03.PRD.MD) R01, R09, R10, R11, [04.TRD.MD](../docs/04.TRD.MD), [05.UI-UX.MD](../docs/05.UI-UX.MD), [10.CONTRACTS.MD](../docs/10.CONTRACTS.MD), [12.SECURITY.MD](../docs/12.SECURITY.MD), [14.DEPLOYMENT.MD](../docs/14.DEPLOYMENT.MD)

## Outcome

Extend import to the supported private asset set, remap references and reapply retention choices. Reconcile identity change, consent and interrupted transfers.

## Scope

**Boundary** — T08 import integration and retention reconciliation. Confirm paths and coordinate overlapping writes before editing.

**Out of scope** — Revision-specific migration or provider keys.

## Acceptance and evidence

- [ ] Import a guest kit with text and optional artwork, reopen as the owner in another browser and compare content. Verify asset cleanup after confirmed deletion.
- [ ] Retry after partial upload without orphaned or duplicate objects. Reject unsupported versions explicitly. Test revocation and cross-user references.
- [ ] Verify the owning contracts and run applicable lint, type, test, build and secret checks. For visible changes check keyboard, focus, phone layout and reduced motion.

Evidence plan: End-to-end import and deletion trace, object counts and RLS results. Link redacted artifacts from the AC-040 PR below. Record commands or steps, inputs, tested SHA and expected versus actual behavior. Distinguish fixtures from live results. Any failed criterion or missing live prerequisite prevents acceptance.

## Execution record

- Owner and branch: Unassigned
- Base and tested revisions: Not started
- PR and artifacts: Not opened
- Checks: NOT RUN
- Limitations and outstanding blockers: Verify prerequisites and external access at pickup.
- Review and acceptance: Pending
- Handoff: Verify the merged behavior before releasing dependents.

[Ticket rules](TICKET-RULES.md)
