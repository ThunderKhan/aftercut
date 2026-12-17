# AC-061 — Opt in to one approved upload announcement

- Status: OPEN
- Priority: P3
- Owner: Unassigned
- Blocked by: [AC-060](AC-060-establish-a-zero-cost-upload-monitor.md) (verified source and destination policy)
- Shared write scope: Relay settings, consent and project matching
- Source: [13.ROADMAP.MD](../docs/13.ROADMAP.MD) T14, [03.PRD.MD](../docs/03.PRD.MD) R16, [05.UI-UX.MD](../docs/05.UI-UX.MD), [10.CONTRACTS.MD](../docs/10.CONTRACTS.MD), [12.SECURITY.MD](../docs/12.SECURITY.MD), [14.DEPLOYMENT.MD](../docs/14.DEPLOYMENT.MD)

## Outcome

Build /studio/relay with destination setup, a preview of one approved announcement, explicit project match and opt-in. Scope secrets to owners and enforce disable and revoke immediately.

## Scope

**Boundary** — Relay settings, consent and project matching. Confirm paths and coordinate overlapping writes before editing.

**Out of scope** — Sending messages or a campaign copy module.

## Acceptance and evidence

- [ ] Replay a matching synthetic upload and inspect the pending delivery for the exact approved revision. Change the draft, revoke and verify pending work cannot send.
- [ ] Unmatched, ambiguous, stale, disabled or foreign projects create no authorized delivery. Never store plaintext in UI responses, logs or public records.
- [ ] Assert zero outbound notifications in preview, matching and consent tests. Actual delivery is a separate gate.

Evidence plan: Consent transition tests, redacted configuration and keyboard trace. Link redacted artifacts from the AC-061 PR below. Record commands or steps, inputs, tested SHA and expected versus actual behavior. Distinguish fixtures from live results. Any failed criterion or missing live prerequisite prevents acceptance.

## Execution record

- Owner and branch: Unassigned
- Base and tested revisions: Not started
- PR and artifacts: Not opened
- Checks: NOT RUN
- Limitations and outstanding blockers: Verify prerequisites and external access at pickup.
- Review and acceptance: Pending
- Handoff: Verify the merged behavior before releasing dependents.

[Ticket rules](TICKET-RULES.md)
