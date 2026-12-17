# AC-018 — Attach optional release context

- Status: IN_PROGRESS
- Priority: P1
- Owner: Codex
- Blocked by: [AC-012](AC-012-recover-a-failed-generation-without-duplicating-work.md) (working Quick flow)
- Shared write scope: Guest inputs, normalization and source IDs
- Source: [13.ROADMAP.MD](../docs/13.ROADMAP.MD) T04, [03.PRD.MD](../docs/03.PRD.MD) R01, R02, R14, [05.UI-UX.MD](../docs/05.UI-UX.MD), [10.CONTRACTS.MD](../docs/10.CONTRACTS.MD), [11.AI-PIPELINE.MD](../docs/11.AI-PIPELINE.MD), [12.SECURITY.MD](../docs/12.SECURITY.MD)

## Outcome

Add optional creative brief, genre, mood, audience, intent, pasted lyrics or scripts, credits and links. Separate untrusted text from instructions and assign stable evidence references.

## Scope

**Boundary** — Guest inputs, normalization and source IDs. Confirm paths and coordinate overlapping writes before editing.

**Out of scope** — File uploads and automated transcription.

## Acceptance and evidence

- [ ] Compare topic-only output with an enriched fictional project. Reload and confirm the approved credits and exact references are available to generation.
- [ ] Test malformed URLs and instruction-like text. Never fetch a link, run embedded instructions, claim a link was analyzed or fabricate missing credits.
- [ ] Verify the owning contracts and run applicable lint, type, test, build and secret checks. For visible changes check keyboard, focus, phone layout and reduced motion.

Evidence plan: Normalized fixtures and network trace showing no URL fetch. Link redacted artifacts from the AC-018 PR below. Record commands or steps, inputs, tested SHA and expected versus actual behavior. Distinguish fixtures from live results. Any failed criterion or missing live prerequisite prevents acceptance.

## Execution record

- Owner and branch: Codex · `ac/AC-018-guest-release-context`
- Base and tested revisions: `299a480be01779777deed73207da4440bf31ac9a` plus the AC-018 context overlay (basic type integration)
- PR and artifacts: [branch](https://github.com/ThunderKhan/aftercut/tree/ac/AC-018-guest-release-context) · [source contracts](../src/services/release-context.ts) · [optional context editor](../src/browser/guest-context-editor.tsx)
- PASS — `tsc --noEmit --incremental false` and `git diff --check` ran on the pinned AC-012 workspace with the AC-018 overlay.
- NOT RUN — Runtime create/reload, malformed URL and no-fetch traces, viewport/a11y checks, full automated suite, or topic-only vs enriched generation. Deferred to end-of-batch verification.
- Limitations and outstanding blockers: The Quick local fixture still uses the topic only. The context is browser-local data with durable source references, not a live analysis, upload or provider call. Links are saved as unvisited references, not factual evidence.
- Review and acceptance: Pending end-of-batch verification. This branch is separate from the P0 preview.
- Handoff: Read `releaseContextData` for deliberately separated creator-supplied evidence and unvisited reference URLs. A context change advances the input revision without overwriting a prior kit row.

[Ticket rules](TICKET-RULES.md)
