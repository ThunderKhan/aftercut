# AC-060 — Establish a zero-cost upload monitor

- Status: OPEN
- Priority: P3
- Owner: Unassigned
- Blocked by: [AC-057](AC-057-accept-the-core-release-on-a-verified-deployment.md) (verified core release)
- Shared write scope: Relay feasibility and source adapter contract
- Source: [13.ROADMAP.MD](../docs/13.ROADMAP.MD) T14, [03.PRD.MD](../docs/03.PRD.MD) R16, [06.QA.MD](../docs/06.QA.MD), [07.DECISIONS.MD](../docs/07.DECISIONS.MD), [12.SECURITY.MD](../docs/12.SECURITY.MD), [14.DEPLOYMENT.MD](../docs/14.DEPLOYMENT.MD)

## Outcome

Check YouTube feed or API permission, quota and polling or event support, scheduling limits, destination terms and free eligibility. Define authenticated destination handling and retry budgets.

## Scope

**Boundary** — Relay feasibility and source adapter contract. Confirm paths and coordinate overlapping writes before editing.

**Out of scope** — Production monitoring or any outbound delivery.

## Acceptance and evidence

- [ ] With an authorized test source, demonstrate detection of one stable upload ID under the documented schedule. Compare duplicate, delayed and out-of-order events offline.
- [ ] Missing free scheduling, credentials, unsupported terms or ambiguous identity must leave monitoring disabled. Never send an announcement during discovery.
- [ ] Record dated sources, versions and measured observations separately from estimates. Leave unverified capabilities disabled.

Evidence plan: Dated source and scheduler matrix, sanitized IDs and fixture replay. Link redacted artifacts from the AC-060 PR below. Record commands or steps, inputs, tested SHA and expected versus actual behavior. Distinguish fixtures from live results. Any failed criterion or missing live prerequisite prevents acceptance.

## Execution record

- Owner and branch: Unassigned
- Base and tested revisions: Not started
- PR and artifacts: Not opened
- Checks: NOT RUN
- Limitations and outstanding blockers: Verify prerequisites and external access at pickup.
- Review and acceptance: Pending
- Handoff: Verify the merged behavior before releasing dependents.

Read-only planning: [Pages and Relay prerequisites](../docs/evidence/extensions/PAGES-RELAY-PREPARATION.MD). Core release remains a blocking prerequisite; no behavior or acceptance has changed.

[Ticket rules](TICKET-RULES.md)
