# AC-037 — Save projects under session ownership

- Status: OPEN
- Priority: P2
- Owner: Unassigned
- Blocked by: [AC-036](AC-036-sign-in-and-out-without-losing-guest-work.md) (verified account session)
- Shared write scope: Project migrations, RLS, /api/projects and cloud repository
- Source: [13.ROADMAP.MD](../docs/13.ROADMAP.MD) T08, [03.PRD.MD](../docs/03.PRD.MD) R09, R10, R14, [04.TRD.MD](../docs/04.TRD.MD), [10.CONTRACTS.MD](../docs/10.CONTRACTS.MD), [12.SECURITY.MD](../docs/12.SECURITY.MD), [14.DEPLOYMENT.MD](../docs/14.DEPLOYMENT.MD)

## Outcome

Implement project CRUD through the existing contracts with session-derived ownership, revision comparison, safe deletion confirmation and per-row policies. Use compatible migrations and document rollback.

## Scope

**Boundary** — Project migrations, RLS, /api/projects and cloud repository. Confirm paths and coordinate overlapping writes before editing.

**Out of scope** — Uncontrolled sync or public project links.

## Acceptance and evidence

- [ ] User A creates and updates a project, returns in a fresh browser and sees the same revision. Verify direct database and application access as A, B and anonymous.
- [ ] A forged owner, foreign ID, expired session or stale update must never read or alter someone else’s project. Check canceled and confirmed deletion.
- [ ] Verify the owning contracts and run applicable lint, type, test, build and secret checks. For visible changes check keyboard, focus, phone layout and reduced motion.

Evidence plan: Migration rehearsal, RLS table and two-account browser proof. Link redacted artifacts from the AC-037 PR below. Record commands or steps, inputs, tested SHA and expected versus actual behavior. Distinguish fixtures from live results. Any failed criterion or missing live prerequisite prevents acceptance.

## Execution record

- Owner and branch: Unassigned
- Base and tested revisions: Not started
- PR and artifacts: Not opened
- Checks: NOT RUN
- Limitations and outstanding blockers: Verify prerequisites and external access at pickup.
- Review and acceptance: Pending
- Handoff: Verify the merged behavior before releasing dependents.

### Gated draft workspace

- Studio links to the [account workspace](../src/app/studio/account/page.tsx). It can list recent drafts, open one owned draft, create, and save topic, format and language using the current account stamp and exact revision. No delete, assets, context or approval/history is accepted.
- The normal runner cannot contact account storage. The dedicated loopback storage preview still requires owner-approved provisioning and a verified second factor. SQL remains [review material](../docs/evidence/AC-037/ACCOUNT-PROJECT-PREPARATION.md).
- NOT RUN — after owner provisioning, check two-account separation, lost receipts and stale edits, same-session revision CAS, keyboard and phone layouts. Do not mark this ticket complete from source or automatic guest smoke checks.

[Ticket rules](TICKET-RULES.md)
