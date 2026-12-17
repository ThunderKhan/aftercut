# AC-005 — Reject invalid ticket graphs in CI

- Status: IN_REVIEW
- Priority: P0
- Owner: Codex
- Blocked by: [AC-001](AC-001-boot-a-checked-next-js-workspace.md) (CI entry point)
- Shared write scope: Ticket parser, CI workflow
- Source: [13.ROADMAP.MD](../docs/13.ROADMAP.MD) T01, [03.PRD.MD](../docs/03.PRD.MD) R14, [06.QA.MD](../docs/06.QA.MD), [engineering baseline](../ENGINEERING.MD) and [ticket policy](TICKET-RULES.md)

## Outcome

Install a read-only check for canonical filenames, IDs, priority, lifecycle, execution record, direct edges and cycle-free reachability. Ignore the two policy files. Use only the root tracker and reject references to a second tracker.

## Scope

**Boundary** — Ticket parser, CI workflow. Confirm paths and coordinate overlapping writes before editing.

**Out of scope** — Changing ticket status automatically.

## Acceptance and evidence

- [x] Cold-run the check on this backlog and print independent roots separately from eligibility requiring integration.
- [x] Mutate temporary copies with a duplicate, dangling edge, self edge, cycle, missing reason, transitive shortcut and premature P3 edge. Each must fail with a useful diagnostic.
- [ ] Demonstrate identical check results locally and in CI on a clean checkout.

Evidence plan: CI transcript and negative fixture table. Link redacted artifacts from the AC-005 PR below. Record commands or steps, inputs, tested SHA and expected versus actual behavior. Distinguish fixtures from live results. Any failed criterion or missing live prerequisite prevents acceptance.

## Execution record

- Owner and branch: Codex · `ac/AC-005-ticket-graph`
- Base and tested revisions: `5af182ce2fdee213e6ac787686da68d12dd4aab6` → `cffb43ca7d820e2ec9ce4d6bbfe11dd67f495082` (workspace source, package and checks read back from GitHub)
- PR and artifacts: [branch](https://github.com/ThunderKhan/aftercut/tree/ac/AC-005-ticket-graph) · [checker](../scripts/check-tickets.mjs) · [fixture cases](../scripts/check-tickets.test.mjs)
- PASS — `npm run check:tickets` on Node 24.24.0: 65 tickets, 99 direct edges, 4 structural roots, 61 integration-gated tickets; all 20 CLI tests passed.
- PASS — The original backlog and an isolated overlay of AC-002 through AC-004 evidence branch records also passed.
- Limitations and outstanding blockers: GitHub Actions equality remains unverified. The graph reports structure, not authorization, merge or live behavior.
- Review and acceptance: Pending batched review and GitHub Actions. This change is stacked on AC-001.
- Handoff: Verify the final CI log and merged behavior; this does not release AC-009 on its own.

[Ticket rules](TICKET-RULES.md)
