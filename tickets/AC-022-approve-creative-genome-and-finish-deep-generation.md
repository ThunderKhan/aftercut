# AC-022 — Approve Creative Genome and finish Deep generation

- Status: OPEN
- Priority: P1
- Owner: Unassigned
- Blocked by: [AC-021](AC-021-ground-deep-analysis-in-supplied-evidence.md) (evidenced context)
- Shared write scope: Genome edits, approval pause and Deep orchestration
- Source: [13.ROADMAP.MD](../docs/13.ROADMAP.MD) T04, [03.PRD.MD](../docs/03.PRD.MD) R02, R03, R04, R14, [05.UI-UX.MD](../docs/05.UI-UX.MD), [10.CONTRACTS.MD](../docs/10.CONTRACTS.MD), [11.AI-PIPELINE.MD](../docs/11.AI-PIPELINE.MD), [12.SECURITY.MD](../docs/12.SECURITY.MD)

## Outcome

Let creators correct or approve context before generation, or proceed without a pause. Show analysis, generation, advisory review and deterministic validation as real stages.

## Scope

**Boundary** — Genome edits, approval pause and Deep orchestration. Confirm paths and coordinate overlapping writes before editing.

**Out of scope** — Locks and partial regeneration.

## Acceptance and evidence

- [ ] Compare one-call Quick with Deep. Pause after analysis, change tone, resume and verify approved context version in the resulting kit. Test continuous Deep separately.
- [ ] No generation while awaiting approval. Review cannot overwrite content. A failed review can retry without losing edits or silently repeating earlier charges.
- [ ] Verify the owning contracts and run applicable lint, type, test, build and secret checks. For visible changes check keyboard, focus, phone layout and reduced motion.

Evidence plan: Stage event trace, request counts, context revision assertions and bounded live run. Link redacted artifacts from the AC-022 PR below. Record commands or steps, inputs, tested SHA and expected versus actual behavior. Distinguish fixtures from live results. Any failed criterion or missing live prerequisite prevents acceptance.

## Execution record

- Owner and branch: Deep workflow guard · `ac/AC-022-deep-workflow`
- Base and tested revisions: `e5f7e05653da2903b64d256c57dd685b0f38042f` plus this source overlay; no runtime verification.
- PR and artifacts: [Account Deep transition policy](../src/services/generation/deep-workflow.ts). No PR per owner.
- Checks: PASS — static TypeScript, scoped lint, import boundaries, and staged diff review. NOT RUN — runtime, browser and live provider checks are deferred.
- Limitations and outstanding blockers: AC-021’s inventoried guest sources and proposal checks do not establish account ownership or any live Deep capability. The isolated policy adds no editor, provider request, route, cloud save, transaction or production mode. Existing Quick still issues a draft-context exchange; an account Deep adapter must derive an approved context only from the committed Genome decision, not the provider or browser.
- Review and acceptance: Pending
- Handoff: Supply an owned, revision-pinned text manifest and qualified Deep authority, never user claims. Persist state and context/draft references via compare-and-set, consume the provider attempt budget atomically before sending, and reconcile only the current worker’s receipt. A reserved phase does not prove dispatch. An uncertain result cannot replay; explicit reauthorization permits at most one review retry proven not dispatched. Review carries a reference, never replacement copy. Read the candidate and editorial revision together from the owner’s store; deterministic validation yields an editable draft, not public approval. Do not release AC-023/024 without actual Deep stage evidence.

[Ticket rules](TICKET-RULES.md)
