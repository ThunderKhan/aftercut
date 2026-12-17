# AC-062 — Deduplicate deliveries and expose bounded retries

- Status: OPEN
- Priority: P3
- Owner: Unassigned
- Blocked by: [AC-061](AC-061-opt-in-to-one-approved-upload-announcement.md) (consented delivery intent)
- Shared write scope: Delivery migration, unique key, scheduler and logs
- Source: [13.ROADMAP.MD](../docs/13.ROADMAP.MD) T14, [03.PRD.MD](../docs/03.PRD.MD) R16, [04.TRD.MD](../docs/04.TRD.MD), [06.QA.MD](../docs/06.QA.MD), [10.CONTRACTS.MD](../docs/10.CONTRACTS.MD), [12.SECURITY.MD](../docs/12.SECURITY.MD), [14.DEPLOYMENT.MD](../docs/14.DEPLOYMENT.MD)

## Outcome

Persist one delivery per project, upload and destination. Recheck authorization before each attempt. Record status, attempts, time and sanitized errors. Require review for uncertain acknowledgments.

## Scope

**Boundary** — Delivery migration, unique key, scheduler and logs. Confirm paths and coordinate overlapping writes before editing.

**Out of scope** — External notifications or guarantees beyond transport semantics.

## Acceptance and evidence

- [ ] Use a fake transport to race two workers and replay events. Observe one initial send, bounded transient retries and a clear terminal status with accessible logs.
- [ ] Permanent failure, ambiguous acceptance and consent withdrawal suppress unsafe retries. Verify tenant isolation and no secret or unpublished material in logs.
- [ ] Repeat the race and cancellation tests with outbound traffic disabled. Live transport verification belongs to each adapter.

Evidence plan: Concurrency replay, attempt table and redacted log render. Link redacted artifacts from the AC-062 PR below. Record commands or steps, inputs, tested SHA and expected versus actual behavior. Distinguish fixtures from live results. Any failed criterion or missing live prerequisite prevents acceptance.

## Execution record

- Owner and branch: Unassigned
- Base and tested revisions: Not started
- PR and artifacts: Not opened
- Checks: NOT RUN
- Limitations and outstanding blockers: Verify prerequisites and external access at pickup.
- Review and acceptance: Pending
- Handoff: Verify the merged behavior before releasing dependents.

[Ticket rules](TICKET-RULES.md)
