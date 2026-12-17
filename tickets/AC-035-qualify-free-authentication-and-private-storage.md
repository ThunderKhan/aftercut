# AC-035 — Qualify free authentication and private storage

- Status: OPEN
- Priority: P2
- Owner: Unassigned
- Blocked by: [AC-009](AC-009-qualify-a-bounded-server-inference-path.md) (T01 runtime evidence)
- Shared write scope: Supabase eligibility and environment contract
- Source: [13.ROADMAP.MD](../docs/13.ROADMAP.MD) T08, [03.PRD.MD](../docs/03.PRD.MD) R10, R11, [04.TRD.MD](../docs/04.TRD.MD), [07.DECISIONS.MD](../docs/07.DECISIONS.MD), [12.SECURITY.MD](../docs/12.SECURITY.MD), [14.DEPLOYMENT.MD](../docs/14.DEPLOYMENT.MD)

## Outcome

Check actual free project limits, storage, egress, recovery, email delivery and redirect requirements. Separate deployment environments and public identifiers from server secrets.

## Scope

**Boundary** — Supabase eligibility and environment contract. Confirm paths and coordinate overlapping writes before editing.

**Out of scope** — Production credential changes or sign-ups on behalf of others.

## Acceptance and evidence

- [ ] Record dated terms, eligibility and tested callback and private bucket capabilities on an authorized isolated target. State the expected deletion and backup limits.
- [ ] If delivery, privacy, isolation or cost cannot be verified, keep production disabled and identify the missing prerequisite. No account billing or unsolicited mail.
- [ ] Record dated sources, versions and measured observations separately from estimates. Leave unverified capabilities disabled.

Evidence plan: Redacted capability report and cleanup record. Link redacted artifacts from the AC-035 PR below. Record commands or steps, inputs, tested SHA and expected versus actual behavior. Distinguish fixtures from live results. Any failed criterion or missing live prerequisite prevents acceptance.

## Execution record

- Owner and branch: Unassigned
- Base and tested revisions: Not started
- PR and artifacts: Not opened
- Checks: NOT RUN
- Limitations and outstanding blockers: Verify prerequisites and external access at pickup.
- Review and acceptance: Pending
- Handoff: Verify the merged behavior before releasing dependents.

[Ticket rules](TICKET-RULES.md)
