# AC-025 — Flag Context Drift before release

- Status: OPEN
- Priority: P1
- Owner: Unassigned
- Blocked by: [AC-023](AC-023-keep-protected-facts-and-a-negative-brief.md) (protected input changes), [AC-024](AC-024-regenerate-one-unlocked-section.md) (selective merge)
- Shared write scope: Input revision invalidation and approval guard
- Source: [13.ROADMAP.MD](../docs/13.ROADMAP.MD) T05, [03.PRD.MD](../docs/03.PRD.MD) R04, R05, R08, [05.UI-UX.MD](../docs/05.UI-UX.MD), [10.CONTRACTS.MD](../docs/10.CONTRACTS.MD), [11.AI-PIPELINE.MD](../docs/11.AI-PIPELINE.MD)

## Outcome

Track context and source changes against the kit input revision. Explain what changed, clear invalid approval and support deliberate reconciliation without discarding locked edits.

## Scope

**Boundary** — Input revision invalidation and approval guard. Confirm paths and coordinate overlapping writes before editing.

**Out of scope** — Revision browser or automatic merge.

## Acceptance and evidence

- [ ] Change credits after approval, reopen, inspect drift, refresh the affected content and explicitly reapprove. Verify preserved locked values.
- [ ] Reject stale saves, export and late regeneration. An unrelated appearance change must not invalidate the kit.
- [ ] Verify the owning contracts and run applicable lint, type, test, build and secret checks. For visible changes check keyboard, focus, phone layout and reduced motion.

Evidence plan: Revision transition table and two-tab conflict reproduction. Link redacted artifacts from the AC-025 PR below. Record commands or steps, inputs, tested SHA and expected versus actual behavior. Distinguish fixtures from live results. Any failed criterion or missing live prerequisite prevents acceptance.

## Execution record

- Owner and branch: Unassigned
- Base and tested revisions: Not started
- PR and artifacts: Not opened
- Checks: NOT RUN
- Limitations and outstanding blockers: Verify prerequisites and external access at pickup.
- Review and acceptance: Pending
- Handoff: Verify the merged behavior before releasing dependents.

[Ticket rules](TICKET-RULES.md)
