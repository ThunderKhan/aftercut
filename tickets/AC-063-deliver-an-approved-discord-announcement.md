# AC-063 — Deliver an approved Discord announcement

- Status: OPEN
- Priority: P3
- Owner: Unassigned
- Blocked by: [AC-062](AC-062-deduplicate-deliveries-and-expose-bounded-retries.md) (idempotent delivery contract)
- Shared write scope: Discord adapter, consent and destination tests
- Source: [13.ROADMAP.MD](../docs/13.ROADMAP.MD) T14, [03.PRD.MD](../docs/03.PRD.MD) R16, [05.UI-UX.MD](../docs/05.UI-UX.MD), [06.QA.MD](../docs/06.QA.MD), [10.CONTRACTS.MD](../docs/10.CONTRACTS.MD), [12.SECURITY.MD](../docs/12.SECURITY.MD), [14.DEPLOYMENT.MD](../docs/14.DEPLOYMENT.MD)

## Outcome

Connect the approved Discord webhook through a restricted server adapter. Escape mentions and unsafe content and display destination status without exposing the webhook.

## Scope

**Boundary** — Discord adapter, consent and destination tests. Confirm paths and coordinate overlapping writes before editing.

**Out of scope** — Telegram and real community posting.

## Acceptance and evidence

- [ ] Verify payload with a local receiver. Only with explicit authorization for the specific test destination, send one approved fictional message and confirm delivery and matching log.
- [ ] Test invalid target, rate limit, timeout, duplicate event, secret redaction and disabled consent. Label external verification blocked without permission.
- [ ] Run the applicable integrated regression and privacy checks on the tested revision. Missing live evidence keeps the gate open.

Evidence plan: Sanitized receiver assertions and separately authorized delivery receipt. Link redacted artifacts from the AC-063 PR below. Record commands or steps, inputs, tested SHA and expected versus actual behavior. Distinguish fixtures from live results. Any failed criterion or missing live prerequisite prevents acceptance.

## Execution record

- Owner and branch: Unassigned
- Base and tested revisions: Not started
- PR and artifacts: Not opened
- Checks: NOT RUN
- Limitations and outstanding blockers: Verify prerequisites and external access at pickup.
- Review and acceptance: Pending
- Handoff: Verify the merged behavior before releasing dependents.

[Ticket rules](TICKET-RULES.md)
