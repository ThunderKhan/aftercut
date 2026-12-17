# AC-054 — Measure live model behavior under a hard budget

- Status: OPEN
- Priority: P2
- Owner: Unassigned
- Blocked by: [AC-053](AC-053-evaluate-thirty-or-more-fictional-releases-offline.md) (repeatable evaluation corpus)
- Shared write scope: Opt-in live evaluation and provider release policy
- Source: [13.ROADMAP.MD](../docs/13.ROADMAP.MD) T12, [03.PRD.MD](../docs/03.PRD.MD) R02, R03, R04, R06, R12, R14, [06.QA.MD](../docs/06.QA.MD), [07.DECISIONS.MD](../docs/07.DECISIONS.MD), [11.AI-PIPELINE.MD](../docs/11.AI-PIPELINE.MD), [12.SECURITY.MD](../docs/12.SECURITY.MD), [14.DEPLOYMENT.MD](../docs/14.DEPLOYMENT.MD)

## Outcome

Use a small authorized subset of the fictional corpus per enabled adapter. Verify current ID, terms, quotas, actual latency, usage, response validity and grounded claims. Enforce a predeclared zero-cost ceiling.

## Scope

**Boundary** — Opt-in live evaluation and provider release policy. Confirm paths and coordinate overlapping writes before editing.

**Out of scope** — Billing upgrades or claims based solely on mocks.

## Acceptance and evidence

- [ ] Reproduce a Quick and eligible Deep path, compare redacted actuals to schema and evidence expectations and record human assessment independently.
- [ ] Stop on quota, charge uncertainty, provider drift, missing keys or unsupported features. No live call in ordinary CI and no replacement with fixture scores.
- [ ] Run the applicable integrated regression and privacy checks on the tested revision. Missing live evidence keeps the gate open.

Evidence plan: Dated per-adapter results with counts, limits and outstanding failures. Link redacted artifacts from the AC-054 PR below. Record commands or steps, inputs, tested SHA and expected versus actual behavior. Distinguish fixtures from live results. Any failed criterion or missing live prerequisite prevents acceptance.

## Execution record

- Owner and branch: Unassigned
- Base and tested revisions: Not started
- PR and artifacts: Not opened
- Checks: NOT RUN
- Limitations and outstanding blockers: Verify prerequisites and external access at pickup.
- Review and acceptance: Pending
- Handoff: Verify the merged behavior before releasing dependents.

[Ticket rules](TICKET-RULES.md)
