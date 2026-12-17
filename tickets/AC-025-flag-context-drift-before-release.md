# AC-025 — Flag Context Drift before release

- Status: OPEN
- Priority: P1
- Owner: JARVIS (local guest safeguard)
- Blocked by: [AC-023](AC-023-keep-protected-facts-and-a-negative-brief.md) (protected input changes), [AC-024](AC-024-regenerate-one-unlocked-section.md) (selective merge)
- Shared write scope: Input revision invalidation and approval guard
- Source: [13.ROADMAP.MD](../docs/13.ROADMAP.MD) T05, [03.PRD.MD](../docs/03.PRD.MD) R04, R05, R08, [05.UI-UX.MD](../docs/05.UI-UX.MD), [10.CONTRACTS.MD](../docs/10.CONTRACTS.MD), [11.AI-PIPELINE.MD](../docs/11.AI-PIPELINE.MD)

## Outcome

Track context and source changes against the kit input revision. Explain what changed, clear invalid approval and support deliberate reconciliation without discarding locked edits.

## Scope

**Boundary** — Input revision invalidation and approval guard. Confirm paths and coordinate overlapping writes before editing.

**Out of scope** — Revision browser or automatic merge.

## Acceptance and evidence

- [ ] Change credits after approval, reopen, inspect drift, refresh the affected content and explicitly reapprove. Verify preserved locked values.
- [ ] Reject stale saves, export and late regeneration. An unrelated appearance change must not invalidate the kit.
- [ ] Verify the owning contracts and run applicable lint, type, test, build and secret checks. For visible changes check keyboard, focus, phone layout and reduced motion.

Evidence plan: Revision transition table and two-tab conflict reproduction. Link redacted artifacts from the AC-025 PR below. Record commands or steps, inputs, tested SHA and expected versus actual behavior. Distinguish fixtures from live results. Any failed criterion or missing live prerequisite prevents acceptance.

## Execution record

- Owner and branch: JARVIS, `ac/AC-025-guest-drift-review` (local guest safeguard).
- Base and tested revisions: `e5f7e05653da2903b64d256c57dd685b0f38042f`; source review only.
- PR and artifacts: No per-ticket PR. Guest-only read-only view using the existing browser project and kit stores.
- Checks: NOT RUN — Browser, runtime, provider, accessibility and integrated workflow verification deferred.
- Limitations and outstanding blockers: AC-023 protected input acceptance and AC-024 selective merge remain open. The view recovers saved editor text only, not unsaved edits, private context, approval or an export. The existing kit row is replaced only after a new sample is explicitly requested and saved against the exact reviewed earlier kit. No history or cloud operations.
- Review and acceptance: Pending. This does not accept AC-025 or release dependent tickets.
- Handoff: Save edits, change private inputs or rename, then reload. Inspect last saved copy and ensure no approval/export controls for it. Cancel a replacement, then try a changed row/revision from a second tab. Confirm only an exact match stores the new unapproved kit and no private records or prior approval are copied.

Guest-only follow-up: [exact-revision lock and replacement preparation](../docs/evidence/AC-025/GUEST-LOCKS.MD). This records source and static evidence, not ticket acceptance.

[Ticket rules](TICKET-RULES.md)
