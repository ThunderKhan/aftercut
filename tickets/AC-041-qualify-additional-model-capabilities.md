# AC-041 — Qualify additional model capabilities

- Status: OPEN
- Priority: P2
- Owner: Unassigned
- Blocked by: [AC-040](AC-040-verify-a-complete-private-project-round-trip.md) (T08 gate and session policy)
- Shared write scope: Provider evidence and adapter registry
- Source: [13.ROADMAP.MD](../docs/13.ROADMAP.MD) T09, [03.PRD.MD](../docs/03.PRD.MD) R02, R12, [04.TRD.MD](../docs/04.TRD.MD), [07.DECISIONS.MD](../docs/07.DECISIONS.MD), [11.AI-PIPELINE.MD](../docs/11.AI-PIPELINE.MD), [12.SECURITY.MD](../docs/12.SECURITY.MD), [14.DEPLOYMENT.MD](../docs/14.DEPLOYMENT.MD)

## Outcome

Recheck Gemini, Groq and OpenRouter for eligible structured text and vision models, fixed hosts, credential modes, limits, free terms, latency and actual developer identity. Add only supported adapters.

## Scope

**Boundary** — Provider evidence and adapter registry. Confirm paths and coordinate overlapping writes before editing.

**Out of scope** — Enabling unverified models or user-entered URLs.

## Acceptance and evidence

- [ ] Run a bounded fictional contract probe for each proposed enabled combination. Compare capability results, model IDs and actual route against the existing Quick contract.
- [ ] Unsupported combinations, absent credentials, incompatible terms and unknown costs remain unavailable. No arbitrary hosts, tool execution or paid failover.
- [ ] Record dated sources, versions and measured observations separately from estimates. Leave unverified capabilities disabled.

Evidence plan: Dated adapter matrix, redacted live results and rejected combinations. Link redacted artifacts from the AC-041 PR below. Record commands or steps, inputs, tested SHA and expected versus actual behavior. Distinguish fixtures from live results. Any failed criterion or missing live prerequisite prevents acceptance.

## Execution record

- Owner and branch: Unassigned
- Base and tested revisions: Not started
- PR and artifacts: Not opened
- Checks: NOT RUN
- Limitations and outstanding blockers: Verify prerequisites and external access at pickup.
- Review and acceptance: Pending
- Handoff: Verify the merged behavior before releasing dependents.

[Ticket rules](TICKET-RULES.md)
