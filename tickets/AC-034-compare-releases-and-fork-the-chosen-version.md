# AC-034 — Compare releases and fork the chosen version

- Status: OPEN
- Priority: P2
- Owner: Unassigned
- Blocked by: [AC-033](AC-033-preserve-immutable-release-history.md) (immutable source snapshots)
- Shared write scope: Release Diff, project duplication and fork service
- Source: [13.ROADMAP.MD](../docs/13.ROADMAP.MD) T07, [03.PRD.MD](../docs/03.PRD.MD) R09, R14, [05.UI-UX.MD](../docs/05.UI-UX.MD), [08.DESIGN.MD](../docs/08.DESIGN.MD), [10.CONTRACTS.MD](../docs/10.CONTRACTS.MD)

## Outcome

Show accessible per-field differences between two snapshots. Duplicate from the project list or fork reviewed content into a new project ID with isolated revision history.

## Scope

**Boundary** — Release Diff, project duplication and fork service. Confirm paths and coordinate overlapping writes before editing.

**Out of scope** — Merge engine or automatic publication.

## Acceptance and evidence

- [ ] Compare changed versus locked fields, fork an older revision, edit the copy and verify the original stays unchanged after reopen.
- [ ] Cancel without creating a duplicate. Do not copy credentials, publication consent, delivery state or foreign asset access. Changes remain understandable without color.
- [ ] Verify the owning contracts and run applicable lint, type, test, build and secret checks. For visible changes check keyboard, focus, phone layout and reduced motion.

Evidence plan: Diff assertions and source-versus-copy trace. Link redacted artifacts from the AC-034 PR below. Record commands or steps, inputs, tested SHA and expected versus actual behavior. Distinguish fixtures from live results. Any failed criterion or missing live prerequisite prevents acceptance.

## Execution record

- Owner and branch: Unassigned
- Base and tested revisions: Not started
- PR and artifacts: Not opened
- Checks: NOT RUN
- Limitations and outstanding blockers: Verify prerequisites and external access at pickup.
- Review and acceptance: Pending
- Handoff: Verify the merged behavior before releasing dependents.

[Ticket rules](TICKET-RULES.md)
