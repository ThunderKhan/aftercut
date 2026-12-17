# AC-006 — Round-trip a versioned release contract

- Status: IN_REVIEW
- Priority: P0
- Owner: JARVIS
- Blocked by: [AC-001](AC-001-boot-a-checked-next-js-workspace.md) (typed test host)
- Shared write scope: Domain schemas, adapters and fixtures
- Source: [13.ROADMAP.MD](../docs/13.ROADMAP.MD) T01, [03.PRD.MD](../docs/03.PRD.MD) R01, R02, R03, R08, R10, R12, [04.TRD.MD](../docs/04.TRD.MD), [10.CONTRACTS.MD](../docs/10.CONTRACTS.MD), [11.AI-PIPELINE.MD](../docs/11.AI-PIPELINE.MD), [12.SECURITY.MD](../docs/12.SECURITY.MD)

## Outcome

Freeze a minimal versioned Project, Context, Kit, Generation and error exchange. Define opaque UUIDs, UTC timestamps, session ownership, revision tokens and additive schema evolution.

## Scope

**Boundary** — Domain schemas, adapters and fixtures. Confirm paths and coordinate overlapping writes before editing.

**Out of scope** — Live provider calls or a database.

## Acceptance and evidence

- [x] Parse a fictional topic through the service boundary, round-trip five distinct strategy entries with rationale, selected title, description, hashtags and separate tags. Check typed errors carry retryability and request ID.
- [x] Reject malformed IDs, duplicate strategies, forged owner, stale revision, bad source references and unsupported schema revisions. Demonstrate prior fixture compatibility.
- [x] Verify the owning contracts and run applicable lint, type, test, build and secret checks. For visible changes check keyboard, focus, phone layout and reduced motion.

Evidence plan: Golden request, response, conflict and invalid-case results. Link redacted artifacts from the AC-006 PR below. Record commands or steps, inputs, tested SHA and expected versus actual behavior. Distinguish fixtures from live results. Any failed criterion or missing live prerequisite prevents acceptance.

## Execution record

- Owner and branch: JARVIS, `ac/AC-006-release-contract`.
- Base and tested revisions: `5af182ce2fdee213e6ac787686da68d12dd4aab6` (AC-001 integration base) → `4da555a69d05a4299b100f3a06c41c3d8aa7d5f5` (all five implementation and fixture files verified against the tested contents).
- PR and artifacts: [PR #8](https://github.com/ThunderKhan/aftercut/pull/8), [v1 exchange](../src/services/release-contract.ts), [tests](../tests/release-contract.test.ts), fictional [request](../tests/fixtures/release-request.v1.json), [result](../tests/fixtures/release-result.v1.json) and [conflict](../tests/fixtures/release-conflict.v1.json).
- Checks: PASS locally, Node 24.24.0 / npm 11.21.3. Locked `npm ci --offline --no-audit --no-fund` on AC-001; `npm run check` on the stack passed dependency validation, 4,565-path secret scan, 5-module import walk, lint, strict types, Vitest (32/32 including 27 contract cases), production build and Playwright (2/2 using local Chromium). The unchanged shell is the browser target; no UI was added.
- Limitations and outstanding blockers: Offline fixtures only. No real inference, database, transport, deployment, or claim of factual accuracy. The host must authenticate the principal, scope source IDs and compare revision again on persistence. AC-009 owns live limits.
- Review and acceptance: Pending final human review. Stacked on the AC-001 branch for verification, not integrated into main.
- Handoff: Retarget after AC-001 integration, rerun CI and verify before release. Keep the original v1 fixture readable: additive fields are optional, breaking changes need a new schema version. The project ID denotes the input topic; further fact references must resolve to host-supplied sources. Each strategy occurs once and serves as its selection key. The host owns revision, receipt IDs and draft approvals; the adapter wraps plain text and actual model identity separately. No source link is fetched.

[Ticket rules](TICKET-RULES.md)
