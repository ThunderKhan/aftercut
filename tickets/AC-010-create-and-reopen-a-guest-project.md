# AC-010 — Create and reopen a guest project

- Status: IN_PROGRESS
- Priority: P0
- Owner: Codex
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

- Owner and branch: Codex · `ac/AC-010-guest-studio`
- Base and tested revisions: `a03e8083a39d455c69c81703e2eb8ca984011b48` plus the AC-010 overlay (basic type integration)
- PR and artifacts: [branch](https://github.com/ThunderKhan/aftercut/tree/ac/AC-010-guest-studio) · [guest storage adapter](../src/browser/guest-project-store.ts) · [studio entry](../src/app/studio/new/page.tsx)
- PASS — `tsc --noEmit --incremental false` on the pinned AC-009 workspace with the AC-010 source overlay and locked dependencies; no TypeScript diagnostics.
- NOT RUN — browser runtime, failed transaction cases, lint, build, automated tests or screenshots; deferred to the agreed batch verification.
- Limitations and outstanding blockers: Deck generation is out of scope. Records are stored in this browser only; no auth, cloud storage, provider calls or account data.
- Review and acceptance: Pending end-of-batch verification and review; no main change.
- Handoff: AC-011 reads the guest project and its input revision. Verify create/reopen, reload, stale writes and storage failures before final acceptance.

### Guest rename follow-up

- Branch: `ac/AC-010-rename-guard`, based on `8dd955cb2368f34ad0f3d1eeec820cf58b335305`.
- Scope: Project list and guest storage only. Preserve the current kit on cancellation or an unchanged name. Confirm before changing the release topic under a current kit, and recheck both project and editorial revisions inside the write transaction. No schema changes, history, automatic rebuild or transfer of approval.
- NOT RUN — automated and browser checks deferred by the owner. Later verify whitespace-only changes, rename with no kit, cancel with an approved kit, editing the kit in a second tab between review and confirmation, and explicitly accepting a new topic. A stale confirmation must not advance the project revision. No acceptance claimed.

[Exact guest deletion review](../docs/evidence/AC-010/GUEST-DELETE-REVIEW.MD) records local source and static checks, not ticket acceptance.

[Ticket rules](TICKET-RULES.md)
