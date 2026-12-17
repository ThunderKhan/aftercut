# AC-050 — Export structured JSON and CSV

- Status: OPEN
- Priority: P2
- Owner: Unassigned
- Blocked by: [AC-031](AC-031-verify-the-entire-p1-workflow-in-both-themes.md) (Passport), [AC-034](AC-034-compare-releases-and-fork-the-chosen-version.md) (versioned selection)
- Shared write scope: Export projection and structured serializers
- Source: [13.ROADMAP.MD](../docs/13.ROADMAP.MD) T11, [03.PRD.MD](../docs/03.PRD.MD) R08, R09, [05.UI-UX.MD](../docs/05.UI-UX.MD), [10.CONTRACTS.MD](../docs/10.CONTRACTS.MD), [12.SECURITY.MD](../docs/12.SECURITY.MD)

## Outcome

Offer versioned public JSON and a CSV of strategy candidates from one approved revision. Preserve multilingual content, quoting and line breaks while protecting spreadsheet consumers.

## Scope

**Boundary** — Export projection and structured serializers. Confirm paths and coordinate overlapping writes before editing.

**Out of scope** — Raw private project dumps or import.

## Acceptance and evidence

- [ ] Parse both downloads back with independent readers. Compare selected fields, five candidate strategies and public values against the approved revision.
- [ ] Reject stale approval. Exercise formula prefixes, embedded delimiters, hidden context and credential markers without spreadsheet execution or disclosure.
- [ ] Verify the owning contracts and run applicable lint, type, test, build and secret checks. For visible changes check keyboard, focus, phone layout and reduced motion.

Evidence plan: Round-trip fixtures and browser download tests. Link redacted artifacts from the AC-050 PR below. Record commands or steps, inputs, tested SHA and expected versus actual behavior. Distinguish fixtures from live results. Any failed criterion or missing live prerequisite prevents acceptance.

## Execution record

- Owner and branch: Unassigned
- Base and tested revisions: Not started
- PR and artifacts: Not opened
- Checks: NOT RUN
- Limitations and outstanding blockers: Verify prerequisites and external access at pickup.
- Review and acceptance: Pending
- Handoff: Verify the merged behavior before releasing dependents.

[Ticket rules](TICKET-RULES.md)
