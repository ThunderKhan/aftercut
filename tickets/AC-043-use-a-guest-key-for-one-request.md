# AC-043 — Use a guest key for one request

- Status: OPEN
- Priority: P2
- Owner: Unassigned
- Blocked by: [AC-042](AC-042-choose-a-model-and-enforce-inference-budgets.md) (capability and rate boundary)
- Shared write scope: Guest key entry and ephemeral adapter call
- Source: [13.ROADMAP.MD](../docs/13.ROADMAP.MD) T09, [03.PRD.MD](../docs/03.PRD.MD) R11, R12, [05.UI-UX.MD](../docs/05.UI-UX.MD), [10.CONTRACTS.MD](../docs/10.CONTRACTS.MD), [11.AI-PIPELINE.MD](../docs/11.AI-PIPELINE.MD), [12.SECURITY.MD](../docs/12.SECURITY.MD)

## Outcome

Allow explicit BYOK consent with cost warning, masked unsaved input and one approved provider call. Hold the key in request memory only and clear it on completion, cancellation or navigation.

## Scope

**Boundary** — Guest key entry and ephemeral adapter call. Confirm paths and coordinate overlapping writes before editing.

**Out of scope** — Remembering guest credentials or charging a user during tests.

## Acceptance and evidence

- [ ] Verify a synthetic credential reaches only the selected adapter. Inspect browser storage, traces, URL and error paths after completion. Separate opt-in authorized live tests from mocks.
- [ ] Declined consent sends nothing. A provider error cannot echo the key or silently consume managed quota. Never persist secret-bearing evidence.
- [ ] Verify the owning contracts and run applicable lint, type, test, build and secret checks. For visible changes check keyboard, focus, phone layout and reduced motion.

Evidence plan: Redaction and lifetime checks with canary values, safe UI capture. Link redacted artifacts from the AC-043 PR below. Record commands or steps, inputs, tested SHA and expected versus actual behavior. Distinguish fixtures from live results. Any failed criterion or missing live prerequisite prevents acceptance.

## Execution record

- Owner and branch: Unassigned
- Base and tested revisions: Not started
- PR and artifacts: Not opened
- Checks: NOT RUN
- Limitations and outstanding blockers: Verify prerequisites and external access at pickup.
- Review and acceptance: Pending
- Handoff: Verify the merged behavior before releasing dependents.

[Ticket rules](TICKET-RULES.md)
