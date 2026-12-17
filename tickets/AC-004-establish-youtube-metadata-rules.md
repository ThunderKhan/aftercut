# AC-004 — Establish YouTube metadata rules

- Status: IN_REVIEW
- Priority: P0
- Owner: Codex
- Blocked by: None
- Shared write scope: Platform constraints and check fixtures
- Source: [13.ROADMAP.MD](../docs/13.ROADMAP.MD) T01, [03.PRD.MD](../docs/03.PRD.MD) R06, R07, [06.QA.MD](../docs/06.QA.MD), [07.DECISIONS.MD](../docs/07.DECISIONS.MD), [11.AI-PIPELINE.MD](../docs/11.AI-PIPELINE.MD)

## Outcome

Verify current title, description, tag and hashtag rules against official guidance. Distinguish API constraints, display truncation and editorial advice. Record date and unit for each rule.

## Scope

**Boundary** — Platform constraints and check fixtures. Confirm paths and coordinate overlapping writes before editing.

**Out of scope** — Live publication or engagement prediction.

## Acceptance and evidence

- [x] Work through fictional samples exactly at each verified bound and just beyond it, including emoji and combining marks.
- [x] Do not turn an undocumented display heuristic into a publishing restriction. Flag contradictory guidance for resolution.
- [x] Record dated sources, versions and measured observations separately from estimates. Leave unverified capabilities disabled.

Evidence plan: Linked sources and boundary input and expected result pairs. Link redacted artifacts from the AC-004 PR below. Record commands or steps, inputs, tested SHA and expected versus actual behavior. Distinguish fixtures from live results. Any failed criterion or missing live prerequisite prevents acceptance.

## Execution record

- Owner and branch: Codex on `ac/AC-004-youtube`
- Base and tested revisions: `38f7b75859a12b7f0845b30b831dc629af6146b3` → `a5d989525067d7bbcff5472c6d266bea63372b62` (fixtures and report)
- PR and artifacts: [PR #3](https://github.com/ThunderKhan/aftercut/pull/3), [dated sources and observations](../evidence/ac-004/README.md), [fixture expectations](../evidence/ac-004/check.mjs), [measurements](../evidence/ac-004/youtube.mts)
- PASS: Read the linked official pages and v3 discovery document on 2026-12-17. Current sources specify 5,000 description characters. The historical byte discrepancy is recorded.
- PASS: `node --test evidence/ac-004/check.mjs` on Node 24.22.3, 7/7 including a clean Git archive. Expected and observed boundaries match for text, pre-filter tag budgets, silent drops and hashtag warnings.
- PASS: TypeScript 5.9.3 `tsc --noEmit --strict --target es2022 --module nodenext evidence/ac-004/youtube.mts`, `git diff --check 38f7b75`, local Markdown links and a targeted common credential pattern scan.
- NOT RUN: App lint, build, integration, E2E and full secret scan (no app tooling on base). No live uploads or publication. Unicode counting, normalization and display behavior remain unverified on YouTube.
- Review and acceptance: Pending human review and integration.
- Handoff: Recheck the merged fixtures and all other [AC-009](AC-009-qualify-a-bounded-server-inference-path.md) prerequisites before execution.

[Ticket rules](TICKET-RULES.md)
