# AC-038 — Enforce private asset retention

- Status: OPEN
- Priority: P2
- Owner: Unassigned
- Blocked by: [AC-037](AC-037-save-projects-under-session-ownership.md) (project ownership), [AC-021](AC-021-ground-deep-analysis-in-supplied-evidence.md) (artwork and subtitle analysis lifecycle)
- Shared write scope: Private storage policies, /api/assets and cleanup
- Source: [13.ROADMAP.MD](../docs/13.ROADMAP.MD) T08, [03.PRD.MD](../docs/03.PRD.MD) R01, R10, R11, [04.TRD.MD](../docs/04.TRD.MD), [05.UI-UX.MD](../docs/05.UI-UX.MD), [10.CONTRACTS.MD](../docs/10.CONTRACTS.MD), [12.SECURITY.MD](../docs/12.SECURITY.MD), [14.DEPLOYMENT.MD](../docs/14.DEPLOYMENT.MD)

## Outcome

Bind each object to its session owner and project, restrict signed URL lifetime and enforce delete-after-analysis or retain-until-delete. Disclose terms before upload and backup limitations.

## Scope

**Boundary** — Private storage policies, /api/assets and cleanup. Confirm paths and coordinate overlapping writes before editing.

**Out of scope** — Using a public bucket or deleting provider backups.

## Acceptance and evidence

- [ ] Upload a fictional image and subtitle as A. Check restricted access, expiry, deletion after analysis and cascading project cleanup. Show truthful pending cleanup state.
- [ ] B and anonymous cannot read or remove assets. Reject mismatched types, oversized files and traversal. Simulate a partial cleanup failure and retry without exposing data.
- [ ] Verify the owning contracts and run applicable lint, type, test, build and secret checks. For visible changes check keyboard, focus, phone layout and reduced motion.

Evidence plan: Bucket policy tests and before and after object inventory. Link redacted artifacts from the AC-038 PR below. Record commands or steps, inputs, tested SHA and expected versus actual behavior. Distinguish fixtures from live results. Any failed criterion or missing live prerequisite prevents acceptance.

## Execution record

- Owner and branch: Unassigned
- Base and tested revisions: Not started
- PR and artifacts: Not opened
- Checks: NOT RUN
- Limitations and outstanding blockers: Verify prerequisites and external access at pickup.
- Review and acceptance: Pending
- Handoff: Verify the merged behavior before releasing dependents.

[Ticket rules](TICKET-RULES.md)
