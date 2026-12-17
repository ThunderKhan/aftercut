# AC-024 — Regenerate one unlocked section

- Status: OPEN
- Priority: P1
- Owner: Unassigned
- Blocked by: [AC-022](AC-022-approve-creative-genome-and-finish-deep-generation.md) (validated Deep kit), [AC-013](AC-013-edit-approve-and-copy-a-kit.md) (editable selection)
- Shared write scope: Creative Lock, POST /api/regenerate and revision guard
- Source: [13.ROADMAP.MD](../docs/13.ROADMAP.MD) T05, [03.PRD.MD](../docs/03.PRD.MD) R05, R14, [05.UI-UX.MD](../docs/05.UI-UX.MD), [10.CONTRACTS.MD](../docs/10.CONTRACTS.MD), [11.AI-PIPELINE.MD](../docs/11.AI-PIPELINE.MD), [12.SECURITY.MD](../docs/12.SECURITY.MD)

## Outcome

Offer per-field locks, section instructions and selective regeneration from compact context. Merge only unlocked requested fields after rechecking the current revision.

## Scope

**Boundary** — Creative Lock, POST /api/regenerate and revision guard. Confirm paths and coordinate overlapping writes before editing.

**Out of scope** — Automatic whole-kit replacement or version merging.

## Acceptance and evidence

- [ ] Generate randomized edit, lock, regenerate and unlock sequences. Demonstrate a changed description with identical locked title and tags.
- [ ] Reject a fully locked request before inference. Deliver a late response after locking or editing and assert no overwrite, duplicate application or loss on failure.
- [ ] Verify the owning contracts and run applicable lint, type, test, build and secret checks. For visible changes check keyboard, focus, phone layout and reduced motion.

Evidence plan: Minimized property counterexample on failure, deterministic replay seed and browser flow. Link redacted artifacts from the AC-024 PR below. Record commands or steps, inputs, tested SHA and expected versus actual behavior. Distinguish fixtures from live results. Any failed criterion or missing live prerequisite prevents acceptance.

## Execution record

- Owner and branch: Local section guard · `ac/AC-024-local-section-guard`
- Base and tested revisions: `6dbad77a29273cffe64caf3c292aa1a773cf7b75` plus the source overlay; no runtime checks.
- PR and artifacts: [Section-change service](../src/services/generation/section-change.ts). No PR. Local proposals only; no generation, route, provider, UI or persistence.
- PASS — Scoped `tsc --noEmit` over the new source and imports, `eslint --max-warnings=0` on the new source and `git diff --cached --check`.
- NOT RUN — Randomized lock sequences, browser, live inference, full build and project checks are deferred.
- Limitations and outstanding blockers: AC-022 Deep and AC-013 acceptance remain open. This covers one selected title (all strategies share the titles lock), plain description text, hashtags or newline-delimited tags. No rich-text rewriting or section instructions yet.
- Review and acceptance: Pending. This preparation does not release AC-025.
- Handoff: Use fresh host-owned IDs and current locks, never a model-supplied state. Reject a locked target before dispatch. Reconcile only against a freshly read edition. Save the proposed unapproved draft and locks together with an atomic owner/project/input/kit/revision check. Do not mutate original generation evidence. Unchanged, stale or invalid results leave the current state untouched.

Guest-only follow-up: [exact-revision lock and replacement preparation](../docs/evidence/AC-025/GUEST-LOCKS.MD). This records source and static evidence, not ticket acceptance.

[Ticket rules](TICKET-RULES.md)
