# AC-027 — Explain Release Readiness at approval

- Status: OPEN
- Priority: P1
- Owner: Unassigned
- Blocked by: [AC-025](AC-025-flag-context-drift-before-release.md) (stale-state policy), [AC-026](AC-026-review-spoilers-and-unsupported-claims.md) (advisory findings)
- Shared write scope: Release checklist, validators and approval transition
- Source: [13.ROADMAP.MD](../docs/13.ROADMAP.MD) T05, [03.PRD.MD](../docs/03.PRD.MD) R05, R06, R08, R14, [05.UI-UX.MD](../docs/05.UI-UX.MD), [06.QA.MD](../docs/06.QA.MD), [10.CONTRACTS.MD](../docs/10.CONTRACTS.MD), [11.AI-PIPELINE.MD](../docs/11.AI-PIPELINE.MD)

## Outcome

Apply verified platform limits, required fields, duplicates, missing facts, conflicts and advisory warnings to the selected title and metadata. Link actionable findings to their fields.

## Scope

**Boundary** — Release checklist, validators and approval transition. Confirm paths and coordinate overlapping writes before editing.

**Out of scope** — Predicting reach or platform acceptance.

## Acceptance and evidence

- [ ] Exercise exact boundaries and Unicode, correct an objective error and see readiness update. Reapprove only the latest valid revision.
- [ ] Prevent approval of stale or invalid data. Clearly distinguish an advisory from a blocking violation and keep missing facts unfilled.
- [ ] Verify the owning contracts and run applicable lint, type, test, build and secret checks. For visible changes check keyboard, focus, phone layout and reduced motion.

Evidence plan: Rule fixture matrix, focus trace and approval tests. Link redacted artifacts from the AC-027 PR below. Record commands or steps, inputs, tested SHA and expected versus actual behavior. Distinguish fixtures from live results. Any failed criterion or missing live prerequisite prevents acceptance.

## Execution record

- Owner and branch: Unassigned
- Base and tested revisions: Not started
- PR and artifacts: Not opened
- Checks: NOT RUN
- Limitations and outstanding blockers: Verify prerequisites and external access at pickup.
- Review and acceptance: Pending
- Handoff: Verify the merged behavior before releasing dependents.

### Local one-line and duplicate checks

- [Release-readiness projection](../src/services/release-readiness.ts), based on `87fd6d45e28ebb7ea983f0d63b83ac7e28987f42`: diagnose an embedded next-line, line separator or paragraph separator in the selected title or one video tag. These are Aftercut’s existing one-line rules, informed by [Unicode §5.8](https://www.unicode.org/versions/Unicode17.0.0/core-spec/chapter-5/), not a new YouTube character limit. The separate hashtag field also rejects an embedded next-line character as invalid whitespace. Descriptions remain multiline.
- Flag exactly repeated entries in the separate hashtag field for manual review. Keep the entries and count them as entered; no case folding, normalization, deduplication or claim that YouTube rejects repeats. No input, approval stamp, or persisted revision is rewritten. If previous copy includes a newly detected break, copy and export are withheld until that copy is corrected and reapproved; the original draft remains editable.
- PASS — Static TypeScript, scoped ESLint, import boundaries, ticket graph, secret scan and staged whitespace checks only.
- NOT RUN — automated/runtime, browser, and platform checks are deferred by the owner. Before acceptance, paste each separator between two words in a title and a video tag; verify field-specific blocking with the same draft retained, correct then reapprove. Verify an embedded next-line break is not accepted within a hashtag. Compare a multiline description and repeated hashtags, which should still be approvable when other checks pass. Actual spoiler and unsupported-claim review remains separate and unverified; AC-027 is not accepted.

[Ticket rules](TICKET-RULES.md)
