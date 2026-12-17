# AC-027 — Explain Release Readiness at approval

- Status: OPEN
- Priority: P1
- Owner: Unassigned
- Blocked by: [AC-025](AC-025-flag-context-drift-before-release.md) (stale-state policy), [AC-026](AC-026-review-spoilers-and-unsupported-claims.md) (advisory findings)
- Shared write scope: Release checklist, validators and approval transition
- Source: [13.ROADMAP.MD](../docs/13.ROADMAP.MD) T05, [03.PRD.MD](../docs/03.PRD.MD) R05, R06, R08, R14, [05.UI-UX.MD](../docs/05.UI-UX.MD), [06.QA.MD](../docs/06.QA.MD), [10.CONTRACTS.MD](../docs/10.CONTRACTS.MD), [11.AI-PIPELINE.MD](../docs/11.AI-PIPELINE.MD)

## Outcome

Apply verified platform limits, required fields, duplicates, missing facts, conflicts and advisory warnings to the selected title and metadata. Link actionable findings to their fields.

## Scope

**Boundary** — Release checklist, validators and approval transition. Confirm paths and coordinate overlapping writes before editing.

**Out of scope** — Predicting reach or platform acceptance.

## Acceptance and evidence

- [ ] Exercise exact boundaries and Unicode, correct an objective error and see readiness update. Reapprove only the latest valid revision.
- [ ] Prevent approval of stale or invalid data. Clearly distinguish an advisory from a blocking violation and keep missing facts unfilled.
- [ ] Verify the owning contracts and run applicable lint, type, test, build and secret checks. For visible changes check keyboard, focus, phone layout and reduced motion.

Evidence plan: Rule fixture matrix, focus trace and approval tests. Link redacted artifacts from the AC-027 PR below. Record commands or steps, inputs, tested SHA and expected versus actual behavior. Distinguish fixtures from live results. Any failed criterion or missing live prerequisite prevents acceptance.

## Execution record

- Owner and branch: Unassigned
- Base and tested revisions: Not started
- PR and artifacts: Not opened
- Checks: NOT RUN
- Limitations and outstanding blockers: Verify prerequisites and external access at pickup.
- Review and acceptance: Pending
- Handoff: Verify the merged behavior before releasing dependents.

[Ticket rules](TICKET-RULES.md)
