# AC-012 — Recover a failed generation without duplicating work

- Status: IN_PROGRESS
- Priority: P0
- Owner: Codex
- Blocked by: [AC-011](AC-011-generate-a-real-guest-quick-kit.md) (real generation path)
- Shared write scope: Generation state machine, API errors and retry UI
- Source: [13.ROADMAP.MD](../docs/13.ROADMAP.MD) T02, [03.PRD.MD](../docs/03.PRD.MD) R02, R03, R12, R14, [05.UI-UX.MD](../docs/05.UI-UX.MD), [06.QA.MD](../docs/06.QA.MD), [10.CONTRACTS.MD](../docs/10.CONTRACTS.MD), [11.AI-PIPELINE.MD](../docs/11.AI-PIPELINE.MD), [12.SECURITY.MD](../docs/12.SECURITY.MD)

## Outcome

Handle timeout, rate limit, unavailable model, malformed output and cancellation with typed errors. Permit at most one bounded repair of invalid structure and safe idempotent retry.

## Scope

**Boundary** — Generation state machine, API errors and retry UI. Confirm paths and coordinate overlapping writes before editing.

**Out of scope** — New providers or background jobs.

## Acceptance and evidence

- [ ] Drive a deterministic malformed-then-valid response and a retryable outage. Show actual retry stage, request ID, recovered kit and preserved prior draft. Reconfirm ordinary Quick uses one call.
- [ ] Replay duplicate submissions, a late reply after revision change and a second malformed response. No overwrite, unbounded repair, duplicate charge attempt or raw error is allowed.
- [ ] Verify the owning contracts and run applicable lint, type, test, build and secret checks. For visible changes check keyboard, focus, phone layout and reduced motion.

Evidence plan: Request-count assertions, stale-write test and in-browser recovery recording. Link redacted artifacts from the AC-012 PR below. Record commands or steps, inputs, tested SHA and expected versus actual behavior. Distinguish fixtures from live results. Any failed criterion or missing live prerequisite prevents acceptance.

## Execution record

- Owner and branch: Codex on `ac/AC-012-recovery`.
- Base and tested revisions: AC-011 local fixture `a2b184b4a23d1c9fd36a4c8dc2355eae8c86792f`. Tested revision pending final review.
- PR and artifacts: No PR opened during local-first work. [Closed seam and verification plan](../docs/evidence/AC-012/README.md).
- Checks: NOT RUN — no extra testing or browser run requested in this pass.
- Limitations and outstanding blockers: Live inference stays disabled. The guest recovery coordinator is in memory and relies on AC-011's atomic local kit save; not a paid-service billing ledger.
- Review and acceptance: Pending. No acceptance checks marked complete.
- Handoff: Use saved `RecoveredQuickKit` only. In final review, prove no duplicate fixture calls or stale writes and distinguish offline behavior from live P0 acceptance.

[Ticket rules](TICKET-RULES.md)
