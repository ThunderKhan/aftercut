# AC-014 — Download approved TXT and Markdown

- Status: OPEN
- Priority: P0
- Owner: Unassigned
- Blocked by: [AC-013](AC-013-edit-approve-and-copy-a-kit.md) (revision approval and public projection)
- Shared write scope: POST /api/export and basic serializers
- Source: [13.ROADMAP.MD](../docs/13.ROADMAP.MD) T03, [03.PRD.MD](../docs/03.PRD.MD) R08, R14, [05.UI-UX.MD](../docs/05.UI-UX.MD), [10.CONTRACTS.MD](../docs/10.CONTRACTS.MD), [12.SECURITY.MD](../docs/12.SECURITY.MD)

## Outcome

Offer guest downloads with stable names, line endings, language-safe text and separate metadata lists. Recheck approval against current input and sanitize links and filenames.

## Scope

**Boundary** — POST /api/export and basic serializers. Confirm paths and coordinate overlapping writes before editing.

**Out of scope** — PDF and structured exports.

## Acceptance and evidence

- [ ] Approve a multiline fictional kit with Unicode and inspect both actual downloads for selected text, credit order and playable reference links.
- [ ] A stale, unapproved or malformed request returns no file. Verify private sentinels and dangerous markup never appear in output.
- [ ] Verify the owning contracts and run applicable lint, type, test, build and secret checks. For visible changes check keyboard, focus, phone layout and reduced motion.

Evidence plan: Golden files, negative API tests and browser download evidence. Link redacted artifacts from the AC-014 PR below. Record commands or steps, inputs, tested SHA and expected versus actual behavior. Distinguish fixtures from live results. Any failed criterion or missing live prerequisite prevents acceptance.

## Execution record

- Owner and branch: Unassigned
- Base and tested revisions: Not started
- PR and artifacts: Not opened
- Checks: NOT RUN
- Limitations and outstanding blockers: Verify prerequisites and external access at pickup.
- Review and acceptance: Pending
- Handoff: Verify the merged behavior before releasing dependents.

[Ticket rules](TICKET-RULES.md)
