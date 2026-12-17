# AC-042 — Choose a model and enforce inference budgets

- Status: OPEN
- Priority: P2
- Owner: Unassigned
- Blocked by: [AC-041](AC-041-qualify-additional-model-capabilities.md) (verified adapter matrix)
- Shared write scope: Selection service, quota ledger and identity surfaces
- Source: [13.ROADMAP.MD](../docs/13.ROADMAP.MD) T09, [03.PRD.MD](../docs/03.PRD.MD) R02, R12, R14, [05.UI-UX.MD](../docs/05.UI-UX.MD), [06.QA.MD](../docs/06.QA.MD), [10.CONTRACTS.MD](../docs/10.CONTRACTS.MD), [11.AI-PIPELINE.MD](../docs/11.AI-PIPELINE.MD), [12.SECURITY.MD](../docs/12.SECURITY.MD)

## Outcome

Expose every verified provider and model with correct local SVG and exact labels. Centralize per-user and guest limits, concurrency, origin, timeouts and daily quotas for every integrated inference path. Require future call sites to use that boundary.

## Scope

**Boundary** — Selection service, quota ledger and identity surfaces. Confirm paths and coordinate overlapping writes before editing.

**Out of scope** — Key storage or automated provider switching.

## Acceptance and evidence

- [ ] Change providers, inspect real processing, history and provenance. With concurrent requests at the last quota unit, only one proceeds. Verify quota reset behavior.
- [ ] Block unsupported capabilities and stale selections before sending. Consent is mandatory for text-only downgrade. A model mismatch cannot masquerade as the requested developer.
- [ ] Verify the owning contracts and run applicable lint, type, test, build and secret checks. For visible changes check keyboard, focus, phone layout and reduced motion.

Evidence plan: Quota race tests, request counts, identity fixtures and live selection recording. Link redacted artifacts from the AC-042 PR below. Record commands or steps, inputs, tested SHA and expected versus actual behavior. Distinguish fixtures from live results. Any failed criterion or missing live prerequisite prevents acceptance.

## Execution record

- Owner and branch: Unassigned
- Base and tested revisions: Not started
- PR and artifacts: Not opened
- Checks: NOT RUN
- Limitations and outstanding blockers: Verify prerequisites and external access at pickup.
- Review and acceptance: Pending
- Handoff: Verify the merged behavior before releasing dependents.

[Ticket rules](TICKET-RULES.md)
