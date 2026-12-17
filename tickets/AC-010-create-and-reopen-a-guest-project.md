# AC-010 — Create and reopen a guest project

- Status: OPEN
- Priority: P0
- Owner: Unassigned
- Blocked by: [AC-009](AC-009-qualify-a-bounded-server-inference-path.md) (T01 qualified runtime)
- Shared write scope: Studio entry, project service and guest repository
- Source: [13.ROADMAP.MD](../docs/13.ROADMAP.MD) T02, [03.PRD.MD](../docs/03.PRD.MD) R01, R10, R14, [04.TRD.MD](../docs/04.TRD.MD), [05.UI-UX.MD](../docs/05.UI-UX.MD), [10.CONTRACTS.MD](../docs/10.CONTRACTS.MD), [12.SECURITY.MD](../docs/12.SECURITY.MD)

## Outcome

Build /studio and /studio/new with topic-only creation and optional song, film, music video or trailer type. Persist validated guest projects in IndexedDB and open the project route without login.

## Scope

**Boundary** — Studio entry, project service and guest repository. Confirm paths and coordinate overlapping writes before editing.

**Out of scope** — Cloud import, duplication and AI calls.

## Acceptance and evidence

- [ ] Create one draft per type, reload and reopen by opaque ID. Rename and confirm deletion from the list. Show useful empty and blocked-storage recovery.
- [ ] Reject empty and oversized topics. Cancel deletion and simulate failed writes without losing the last good draft or pretending it saved.
- [ ] Verify the owning contracts and run applicable lint, type, test, build and secret checks. For visible changes check keyboard, focus, phone layout and reduced motion.

Evidence plan: Browser trace for create, reload, rename and delete. Link redacted artifacts from the AC-010 PR below. Record commands or steps, inputs, tested SHA and expected versus actual behavior. Distinguish fixtures from live results. Any failed criterion or missing live prerequisite prevents acceptance.

## Execution record

- Owner and branch: Unassigned
- Base and tested revisions: Not started
- PR and artifacts: Not opened
- Checks: NOT RUN
- Limitations and outstanding blockers: Verify prerequisites and external access at pickup.
- Review and acceptance: Pending
- Handoff: Verify the merged behavior before releasing dependents.

[Ticket rules](TICKET-RULES.md)
