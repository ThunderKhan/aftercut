# AC-045 — Replace, revoke and rotate saved credentials

- Status: OPEN
- Priority: P2
- Owner: Unassigned
- Blocked by: [AC-044](AC-044-store-and-test-an-account-key-securely.md) (encrypted key records)
- Shared write scope: Credential lifecycle, version migration and rotation guide
- Source: [13.ROADMAP.MD](../docs/13.ROADMAP.MD) T09, [03.PRD.MD](../docs/03.PRD.MD) R11, R12, R14, [05.UI-UX.MD](../docs/05.UI-UX.MD), [10.CONTRACTS.MD](../docs/10.CONTRACTS.MD), [11.AI-PIPELINE.MD](../docs/11.AI-PIPELINE.MD), [12.SECURITY.MD](../docs/12.SECURITY.MD), [14.DEPLOYMENT.MD](../docs/14.DEPLOYMENT.MD)

## Outcome

Implement confirmed replacement and deletion, stale-reference rejection and a tested key-encryption rotation plan with compatible transition and rollback. Verify authenticated generation uses the active key.

## Scope

**Boundary** — Credential lifecycle, version migration and rotation guide. Confirm paths and coordinate overlapping writes before editing.

**Out of scope** — Rotating real production secrets without approval.

## Acceptance and evidence

- [ ] Replace one provider credential and compare fingerprints, use it in a test request, rotate encryption versions, then delete and verify subsequent use is rejected.
- [ ] Cancelled replacement leaves the old record intact. Simulate partial migration, revoked access and provider failure without plaintext, duplicate calls or fallback.
- [ ] Verify the owning contracts and run applicable lint, type, test, build and secret checks. For visible changes check keyboard, focus, phone layout and reduced motion.

Evidence plan: Migration rehearsal, lifecycle state tests and redacted browser flow. Link redacted artifacts from the AC-045 PR below. Record commands or steps, inputs, tested SHA and expected versus actual behavior. Distinguish fixtures from live results. Any failed criterion or missing live prerequisite prevents acceptance.

## Execution record

- Owner and branch: Unassigned
- Base and tested revisions: Not started
- PR and artifacts: Not opened
- Checks: NOT RUN
- Limitations and outstanding blockers: Verify prerequisites and external access at pickup.
- Review and acceptance: Pending
- Handoff: Verify the merged behavior before releasing dependents.

[Ticket rules](TICKET-RULES.md)
