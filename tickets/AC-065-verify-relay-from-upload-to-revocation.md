# AC-065 — Verify Relay from upload to revocation

- Status: OPEN
- Priority: P3
- Owner: Unassigned
- Blocked by: [AC-063](AC-063-deliver-an-approved-discord-announcement.md) (Discord path), [AC-064](AC-064-deliver-an-approved-telegram-announcement.md) (Telegram path)
- Shared write scope: Relay release checks, user guidance and operations
- Source: [13.ROADMAP.MD](../docs/13.ROADMAP.MD) T14, [03.PRD.MD](../docs/03.PRD.MD) R16, [05.UI-UX.MD](../docs/05.UI-UX.MD), [06.QA.MD](../docs/06.QA.MD), [10.CONTRACTS.MD](../docs/10.CONTRACTS.MD), [12.SECURITY.MD](../docs/12.SECURITY.MD), [14.DEPLOYMENT.MD](../docs/14.DEPLOYMENT.MD)

## Outcome

Verify scheduled observation, explicit approval, per-destination dedupe, revocation, cleanup and recovery under verified free limits. Document how to disconnect and reconcile uncertain attempts.

## Scope

**Boundary** — Relay release checks, user guidance and operations. Confirm paths and coordinate overlapping writes before editing.

**Out of scope** — Enabling real channels without explicit consent.

## Acceptance and evidence

- [ ] Run a controlled upload replay with independent destination outcomes, then confirm disable and deletion. Check authorized live evidence separately for both paths.
- [ ] Replay a duplicate during an outage and withdraw authorization mid-retry. No cross-destination retry, unauthorized send or sensitive delivery history is allowed.
- [ ] Run the applicable integrated regression and privacy checks on the tested revision. Missing live evidence keeps the gate open.

Evidence plan: End-to-end event ledger, denial assertions, monitoring and rollback instructions. Link redacted artifacts from the AC-065 PR below. Record commands or steps, inputs, tested SHA and expected versus actual behavior. Distinguish fixtures from live results. Any failed criterion or missing live prerequisite prevents acceptance.

## Execution record

- Owner and branch: Unassigned
- Base and tested revisions: Not started
- PR and artifacts: Not opened
- Checks: NOT RUN
- Limitations and outstanding blockers: Verify prerequisites and external access at pickup.
- Review and acceptance: Pending
- Handoff: Verify the merged behavior before releasing dependents.

[Ticket rules](TICKET-RULES.md)
