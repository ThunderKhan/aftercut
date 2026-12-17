# AC-033 — Preserve immutable release history

- Status: OPEN
- Priority: P2
- Owner: Unassigned
- Blocked by: [AC-032](AC-032-edit-a-safe-tiptap-description.md) (versioned rich content)
- Shared write scope: Revision repository and history panel
- Source: [13.ROADMAP.MD](../docs/13.ROADMAP.MD) T07, [03.PRD.MD](../docs/03.PRD.MD) R05, R09, [04.TRD.MD](../docs/04.TRD.MD), [05.UI-UX.MD](../docs/05.UI-UX.MD), [10.CONTRACTS.MD](../docs/10.CONTRACTS.MD), [12.SECURITY.MD](../docs/12.SECURITY.MD)

## Outcome

Record immutable snapshots with parent, UTC timestamp, generation identity and approval state. Make restores explicit and append a new revision rather than moving history.

## Scope

**Boundary** — Revision repository and history panel. Confirm paths and coordinate overlapping writes before editing.

**Out of scope** — Branch merging or cross-account sharing.

## Acceptance and evidence

- [ ] Create A and B, restore A, inspect new C and prove A and B remain byte-equivalent. Reopen the history after a reload.
- [ ] Reject stale or unrelated snapshots. Cancel a restore with no write and simulate storage failure without losing the active draft.
- [ ] Verify the owning contracts and run applicable lint, type, test, build and secret checks. For visible changes check keyboard, focus, phone layout and reduced motion.

Evidence plan: State-machine test, serialized lineage and browser trace. Link redacted artifacts from the AC-033 PR below. Record commands or steps, inputs, tested SHA and expected versus actual behavior. Distinguish fixtures from live results. Any failed criterion or missing live prerequisite prevents acceptance.

## Execution record

- Owner and branch: Unassigned
- Base and tested revisions: Not started
- PR and artifacts: Not opened
- Checks: NOT RUN
- Limitations and outstanding blockers: Verify prerequisites and external access at pickup.
- Review and acceptance: Pending
- Handoff: Verify the merged behavior before releasing dependents.

[Ticket rules](TICKET-RULES.md)
