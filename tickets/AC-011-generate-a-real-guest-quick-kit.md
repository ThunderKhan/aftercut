# AC-011 — Generate a real guest Quick kit

- Status: OPEN
- Priority: P0
- Owner: Unassigned
- Blocked by: [AC-010](AC-010-create-and-reopen-a-guest-project.md) (local project and input revision)
- Shared write scope: POST /api/generate, first adapter, project result
- Source: [13.ROADMAP.MD](../docs/13.ROADMAP.MD) T02, [03.PRD.MD](../docs/03.PRD.MD) R02, R03, R12, R14, [04.TRD.MD](../docs/04.TRD.MD), [05.UI-UX.MD](../docs/05.UI-UX.MD), [10.CONTRACTS.MD](../docs/10.CONTRACTS.MD), [11.AI-PIPELINE.MD](../docs/11.AI-PIPELINE.MD), [12.SECURITY.MD](../docs/12.SECURITY.MD), [14.DEPLOYMENT.MD](../docs/14.DEPLOYMENT.MD)

## Outcome

Send a validated guest topic through one managed generation call with a versioned prompt. Bind anonymous session, origin, quotas and expected revision. Persist valid results with actual provider, model, latency and usage when supplied.

## Scope

**Boundary** — POST /api/generate, first adapter, project result. Confirm paths and coordinate overlapping writes before editing.

**Out of scope** — Deep analysis, silent provider switching and fabricated fallback.

## Acceptance and evidence

- [ ] Run an authorized bounded live topic through /studio/new. Show real stages, host and family marks, five strategies with rationale, description, hashtags and separate tags. Reopen the kit offline.
- [ ] Reject invalid payload, unsupported model, malicious topic instructions and ungrounded credits or links. Never expose credentials in client bundles, telemetry or upstream errors.
- [ ] Verify the owning contracts and run applicable lint, type, test, build and secret checks. For visible changes check keyboard, focus, phone layout and reduced motion.

Evidence plan: One redacted live request trace, rendered kit and deterministic CI contract cases. Link redacted artifacts from the AC-011 PR below. Record commands or steps, inputs, tested SHA and expected versus actual behavior. Distinguish fixtures from live results. Any failed criterion or missing live prerequisite prevents acceptance.

## Execution record

- Owner and branch: Unassigned
- Base and tested revisions: Not started
- PR and artifacts: Not opened
- Checks: NOT RUN
- Limitations and outstanding blockers: Verify prerequisites and external access at pickup.
- Review and acceptance: Pending
- Handoff: Verify the merged behavior before releasing dependents.

[Ticket rules](TICKET-RULES.md)
