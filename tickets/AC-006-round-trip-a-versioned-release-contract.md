# AC-006 — Round-trip a versioned release contract

- Status: OPEN
- Priority: P0
- Owner: Unassigned
- Blocked by: [AC-001](AC-001-boot-a-checked-next-js-workspace.md) (typed test host)
- Shared write scope: Domain schemas, adapters and fixtures
- Source: [13.ROADMAP.MD](../docs/13.ROADMAP.MD) T01, [03.PRD.MD](../docs/03.PRD.MD) R01, R02, R03, R08, R10, R12, [04.TRD.MD](../docs/04.TRD.MD), [10.CONTRACTS.MD](../docs/10.CONTRACTS.MD), [11.AI-PIPELINE.MD](../docs/11.AI-PIPELINE.MD), [12.SECURITY.MD](../docs/12.SECURITY.MD)

## Outcome

Freeze a minimal versioned Project, Context, Kit, Generation and error exchange. Define opaque UUIDs, UTC timestamps, session ownership, revision tokens and additive schema evolution.

## Scope

**Boundary** — Domain schemas, adapters and fixtures. Confirm paths and coordinate overlapping writes before editing.

**Out of scope** — Live provider calls or a database.

## Acceptance and evidence

- [ ] Parse a fictional topic through the service boundary, round-trip five distinct strategy entries with rationale, selected title, description, hashtags and separate tags. Check typed errors carry retryability and request ID.
- [ ] Reject malformed IDs, duplicate strategies, forged owner, stale revision, bad source references and unsupported schema revisions. Demonstrate prior fixture compatibility.
- [ ] Verify the owning contracts and run applicable lint, type, test, build and secret checks. For visible changes check keyboard, focus, phone layout and reduced motion.

Evidence plan: Golden request, response, conflict and invalid-case results. Link redacted artifacts from the AC-006 PR below. Record commands or steps, inputs, tested SHA and expected versus actual behavior. Distinguish fixtures from live results. Any failed criterion or missing live prerequisite prevents acceptance.

## Execution record

- Owner and branch: Unassigned
- Base and tested revisions: Not started
- PR and artifacts: Not opened
- Checks: NOT RUN
- Limitations and outstanding blockers: Verify prerequisites and external access at pickup.
- Review and acceptance: Pending
- Handoff: Verify the merged behavior before releasing dependents.

[Ticket rules](TICKET-RULES.md)
