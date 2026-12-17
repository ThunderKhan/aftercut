# AC-002 — Verify zero-cost hosting and runtime limits

- Status: OPEN
- Priority: P0
- Owner: Unassigned
- Blocked by: None
- Shared write scope: Hosting decision and operational limits
- Source: [13.ROADMAP.MD](../docs/13.ROADMAP.MD) T01, [03.PRD.MD](../docs/03.PRD.MD) R12, R14, [07.DECISIONS.MD](../docs/07.DECISIONS.MD), [14.DEPLOYMENT.MD](../docs/14.DEPLOYMENT.MD)

## Outcome

Check Vercel candidate eligibility for this use against current terms. Record runtime, request, duration, transfer and quota ceilings with source dates and an enforceable no-spend policy.

## Scope

**Boundary** — Hosting decision and operational limits. Confirm paths and coordinate overlapping writes before editing.

**Out of scope** — Production deployment or enabling billing.

## Acceptance and evidence

- [ ] Compare a representative guest generation request and streaming or nonstreaming timeout to documented limits. Test on an authorized isolated free target if available.
- [ ] An unknown allowance, ineligible account or required billing leaves the candidate disabled. Report the exact unresolved condition.
- [ ] Record dated sources, versions and measured observations separately from estimates. Leave unverified capabilities disabled.

Evidence plan: Dated eligibility matrix and measured or unverified bounds. Link redacted artifacts from the AC-002 PR below. Record commands or steps, inputs, tested SHA and expected versus actual behavior. Distinguish fixtures from live results. Any failed criterion or missing live prerequisite prevents acceptance.

## Execution record

- Owner and branch: Unassigned
- Base and tested revisions: Not started
- PR and artifacts: Not opened
- Checks: NOT RUN
- Limitations and outstanding blockers: Verify prerequisites and external access at pickup.
- Review and acceptance: Pending
- Handoff: Verify the merged behavior before releasing dependents.

[Ticket rules](TICKET-RULES.md)
