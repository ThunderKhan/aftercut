# AC-005 — Reject invalid ticket graphs in CI

- Status: OPEN
- Priority: P0
- Owner: Unassigned
- Blocked by: [AC-001](AC-001-boot-a-checked-next-js-workspace.md) (CI entry point)
- Shared write scope: Ticket parser, CI workflow
- Source: [13.ROADMAP.MD](../docs/13.ROADMAP.MD) T01, [03.PRD.MD](../docs/03.PRD.MD) R14, [06.QA.MD](../docs/06.QA.MD), [engineering baseline](../ENGINEERING.MD) and [ticket policy](TICKET-RULES.md)

## Outcome

Install a read-only check for canonical filenames, IDs, priority, lifecycle, execution record, direct edges and cycle-free reachability. Ignore the two policy files. Use only the root tracker and reject references to a second tracker.

## Scope

**Boundary** — Ticket parser, CI workflow. Confirm paths and coordinate overlapping writes before editing.

**Out of scope** — Changing ticket status automatically.

## Acceptance and evidence

- [ ] Cold-run the check on this backlog and print independent roots separately from eligibility requiring integration.
- [ ] Mutate temporary copies with a duplicate, dangling edge, self edge, cycle, missing reason, transitive shortcut and premature P3 edge. Each must fail with a useful diagnostic.
- [ ] Demonstrate identical check results locally and in CI on a clean checkout.

Evidence plan: CI transcript and negative fixture table. Link redacted artifacts from the AC-005 PR below. Record commands or steps, inputs, tested SHA and expected versus actual behavior. Distinguish fixtures from live results. Any failed criterion or missing live prerequisite prevents acceptance.

## Execution record

- Owner and branch: Unassigned
- Base and tested revisions: Not started
- PR and artifacts: Not opened
- Checks: NOT RUN
- Limitations and outstanding blockers: Verify prerequisites and external access at pickup.
- Review and acceptance: Pending
- Handoff: Verify the merged behavior before releasing dependents.

[Ticket rules](TICKET-RULES.md)
