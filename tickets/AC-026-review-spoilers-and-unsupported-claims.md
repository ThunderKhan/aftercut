# AC-026 — Review spoilers and unsupported claims

- Status: OPEN
- Priority: P1
- Owner: Unassigned
- Blocked by: [AC-023](AC-023-keep-protected-facts-and-a-negative-brief.md) (protected narrative boundaries)
- Shared write scope: Spoiler Firewall and advisory findings
- Source: [13.ROADMAP.MD](../docs/13.ROADMAP.MD) T05, [03.PRD.MD](../docs/03.PRD.MD) R03, R06, R14, [05.UI-UX.MD](../docs/05.UI-UX.MD), [06.QA.MD](../docs/06.QA.MD), [10.CONTRACTS.MD](../docs/10.CONTRACTS.MD), [11.AI-PIPELINE.MD](../docs/11.AI-PIPELINE.MD)

## Outcome

Compare proposed copy with constraints and evidence. Separate spoiler risk, unsupported claims and unavailable review from deterministic errors. Link findings to the affected passage.

## Scope

**Boundary** — Spoiler Firewall and advisory findings. Confirm paths and coordinate overlapping writes before editing.

**Out of scope** — Content censorship and invented performance scores.

## Acceptance and evidence

- [ ] Use a hidden-ending fixture and a safe synopsis. Inspect the advisory explanation and edit the text without altering locked fields.
- [ ] A malicious subtitle cannot disable policy. Review timeout stays visible. No automatic text mutation or guarantee of safety.
- [ ] Verify the owning contracts and run applicable lint, type, test, build and secret checks. For visible changes check keyboard, focus, phone layout and reduced motion.

Evidence plan: Golden review fixtures, false-positive notes and unavailable-review render. Link redacted artifacts from the AC-026 PR below. Record commands or steps, inputs, tested SHA and expected versus actual behavior. Distinguish fixtures from live results. Any failed criterion or missing live prerequisite prevents acceptance.

## Execution record

- Owner and branch: Unassigned
- Base and tested revisions: Not started
- PR and artifacts: Not opened
- Checks: NOT RUN
- Limitations and outstanding blockers: Verify prerequisites and external access at pickup.
- Review and acceptance: Pending
- Handoff: Verify the merged behavior before releasing dependents.

[Ticket rules](TICKET-RULES.md)
