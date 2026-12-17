# AC-022 — Approve Creative Genome and finish Deep generation

- Status: OPEN
- Priority: P1
- Owner: Unassigned
- Blocked by: [AC-021](AC-021-ground-deep-analysis-in-supplied-evidence.md) (evidenced context)
- Shared write scope: Genome edits, approval pause and Deep orchestration
- Source: [13.ROADMAP.MD](../docs/13.ROADMAP.MD) T04, [03.PRD.MD](../docs/03.PRD.MD) R02, R03, R04, R14, [05.UI-UX.MD](../docs/05.UI-UX.MD), [10.CONTRACTS.MD](../docs/10.CONTRACTS.MD), [11.AI-PIPELINE.MD](../docs/11.AI-PIPELINE.MD), [12.SECURITY.MD](../docs/12.SECURITY.MD)

## Outcome

Let creators correct or approve context before generation, or proceed without a pause. Show analysis, generation, advisory review and deterministic validation as real stages.

## Scope

**Boundary** — Genome edits, approval pause and Deep orchestration. Confirm paths and coordinate overlapping writes before editing.

**Out of scope** — Locks and partial regeneration.

## Acceptance and evidence

- [ ] Compare one-call Quick with Deep. Pause after analysis, change tone, resume and verify approved context version in the resulting kit. Test continuous Deep separately.
- [ ] No generation while awaiting approval. Review cannot overwrite content. A failed review can retry without losing edits or silently repeating earlier charges.
- [ ] Verify the owning contracts and run applicable lint, type, test, build and secret checks. For visible changes check keyboard, focus, phone layout and reduced motion.

Evidence plan: Stage event trace, request counts, context revision assertions and bounded live run. Link redacted artifacts from the AC-022 PR below. Record commands or steps, inputs, tested SHA and expected versus actual behavior. Distinguish fixtures from live results. Any failed criterion or missing live prerequisite prevents acceptance.

## Execution record

- Owner and branch: Unassigned
- Base and tested revisions: Not started
- PR and artifacts: Not opened
- Checks: NOT RUN
- Limitations and outstanding blockers: Verify prerequisites and external access at pickup.
- Review and acceptance: Pending
- Handoff: Verify the merged behavior before releasing dependents.

[Ticket rules](TICKET-RULES.md)
