# AC-003 — Prove one managed provider can return a real kit

- Status: OPEN
- Priority: P0
- Owner: Unassigned
- Blocked by: None
- Shared write scope: Provider capability evidence and cost policy
- Source: [13.ROADMAP.MD](../docs/13.ROADMAP.MD) T01, [03.PRD.MD](../docs/03.PRD.MD) R02, R03, R12, [07.DECISIONS.MD](../docs/07.DECISIONS.MD), [11.AI-PIPELINE.MD](../docs/11.AI-PIPELINE.MD), [12.SECURITY.MD](../docs/12.SECURITY.MD), [14.DEPLOYMENT.MD](../docs/14.DEPLOYMENT.MD)

## Outcome

Check Gemini, Groq and OpenRouter candidates against official model listings, free quotas and data terms. Select one eligible text model and set an explicit no-charge probe budget before calling it.

## Scope

**Boundary** — Provider capability evidence and cost policy. Confirm paths and coordinate overlapping writes before editing.

**Out of scope** — Adding production adapters or evaluating all models.

## Acceptance and evidence

- [ ] With an authorized server credential send one fictional topic to the approved fixed endpoint. Record actual model ID, structured response validity, latency, usage if returned, quota and data handling.
- [ ] An absent key, unclear charge, unsupported schema or unverified ID blocks live acceptance. Never substitute a fixture or try a paid fallback.
- [ ] Record dated sources, versions and measured observations separately from estimates. Leave unverified capabilities disabled.

Evidence plan: Redacted live response shape and dated model and limits table. Link redacted artifacts from the AC-003 PR below. Record commands or steps, inputs, tested SHA and expected versus actual behavior. Distinguish fixtures from live results. Any failed criterion or missing live prerequisite prevents acceptance.

## Execution record

- Owner and branch: Unassigned
- Base and tested revisions: Not started
- PR and artifacts: Not opened
- Checks: NOT RUN
- Limitations and outstanding blockers: Verify prerequisites and external access at pickup.
- Review and acceptance: Pending
- Handoff: Verify the merged behavior before releasing dependents.

[Ticket rules](TICKET-RULES.md)
