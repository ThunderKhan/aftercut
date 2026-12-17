# AC-032 — Edit a safe Tiptap description

- Status: OPEN
- Priority: P2
- Owner: Unassigned
- Blocked by: [AC-027](AC-027-explain-release-readiness-at-approval.md) (lock and approval invariants)
- Shared write scope: Description schema, editor and serializers
- Source: [13.ROADMAP.MD](../docs/13.ROADMAP.MD) T07, [03.PRD.MD](../docs/03.PRD.MD) R05, R08, [04.TRD.MD](../docs/04.TRD.MD), [05.UI-UX.MD](../docs/05.UI-UX.MD), [10.CONTRACTS.MD](../docs/10.CONTRACTS.MD), [12.SECURITY.MD](../docs/12.SECURITY.MD)

## Outcome

Introduce a compatible reader for existing text, validate allowed Tiptap JSON and preserve multiline text, links, Unicode and locked state across editing and persistence.

## Scope

**Boundary** — Description schema, editor and serializers. Confirm paths and coordinate overlapping writes before editing.

**Out of scope** — New rich-text export formats.

## Acceptance and evidence

- [ ] Open an earlier guest kit, edit with keyboard, reload and compare plain YouTube text against expected line breaks and URLs.
- [ ] Reject unsafe nodes, pasted scripts, invalid URLs and over-limit structures. Preserve the previous good document on failure and verify stale approval clears.
- [ ] Verify the owning contracts and run applicable lint, type, test, build and secret checks. For visible changes check keyboard, focus, phone layout and reduced motion.

Evidence plan: Legacy migration examples, hostile-paste tests and round-trip render. Link redacted artifacts from the AC-032 PR below. Record commands or steps, inputs, tested SHA and expected versus actual behavior. Distinguish fixtures from live results. Any failed criterion or missing live prerequisite prevents acceptance.

## Execution record

- Owner and branch: Unassigned
- Base and tested revisions: Not started
- PR and artifacts: Not opened
- Checks: NOT RUN
- Limitations and outstanding blockers: Verify prerequisites and external access at pickup.
- Review and acceptance: Pending
- Handoff: Verify the merged behavior before releasing dependents.

[Ticket rules](TICKET-RULES.md)
