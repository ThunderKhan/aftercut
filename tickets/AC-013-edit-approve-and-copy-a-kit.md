# AC-013 — Edit, approve and copy a kit

- Status: OPEN
- Priority: P0
- Owner: Unassigned
- Blocked by: [AC-012](AC-012-recover-a-failed-generation-without-duplicating-work.md) (recoverable guest results)
- Shared write scope: Release editor, approval state and clipboard
- Source: [13.ROADMAP.MD](../docs/13.ROADMAP.MD) T03, [03.PRD.MD](../docs/03.PRD.MD) R03, R05, R08, [05.UI-UX.MD](../docs/05.UI-UX.MD), [10.CONTRACTS.MD](../docs/10.CONTRACTS.MD), [12.SECURITY.MD](../docs/12.SECURITY.MD)

## Outcome

Select a strategy, edit the title, description, hashtags and tags, then approve the current revision. Copy a field or the public kit as plain text and preserve edits on reload.

## Scope

**Boundary** — Release editor, approval state and clipboard. Confirm paths and coordinate overlapping writes before editing.

**Out of scope** — Rich text, field locks or downloads.

## Acceptance and evidence

- [ ] Use keyboard controls to select and edit a title. Approve and compare clipboard data with the chosen content after reopening the draft.
- [ ] Changing an approved field invalidates approval. Denied clipboard permission offers manual copy. Never include private prompts, credentials or unrelated candidates in selected text.
- [ ] Verify the owning contracts and run applicable lint, type, test, build and secret checks. For visible changes check keyboard, focus, phone layout and reduced motion.

Evidence plan: Browser trace and exact clipboard assertions. Link redacted artifacts from the AC-013 PR below. Record commands or steps, inputs, tested SHA and expected versus actual behavior. Distinguish fixtures from live results. Any failed criterion or missing live prerequisite prevents acceptance.

## Execution record

- Owner and branch: Unassigned
- Base and tested revisions: Not started
- PR and artifacts: Not opened
- Checks: NOT RUN
- Limitations and outstanding blockers: Verify prerequisites and external access at pickup.
- Review and acceptance: Pending
- Handoff: Verify the merged behavior before releasing dependents.

[Ticket rules](TICKET-RULES.md)
