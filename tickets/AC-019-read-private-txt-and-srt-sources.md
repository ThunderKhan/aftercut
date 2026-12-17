# AC-019 — Read private TXT and SRT sources

- Status: IN_PROGRESS
- Priority: P1
- Owner: Codex
- Blocked by: [AC-018](AC-018-attach-optional-release-context.md) (source reference model)
- Shared write scope: Text import and guest asset metadata
- Source: [13.ROADMAP.MD](../docs/13.ROADMAP.MD) T04, [03.PRD.MD](../docs/03.PRD.MD) R01, R04, R14, [05.UI-UX.MD](../docs/05.UI-UX.MD), [10.CONTRACTS.MD](../docs/10.CONTRACTS.MD), [11.AI-PIPELINE.MD](../docs/11.AI-PIPELINE.MD), [12.SECURITY.MD](../docs/12.SECURITY.MD)

## Outcome

Import bounded files into the project with encoding, type, size and subtitle timing checks. Preview extracted passages with durable source spans, provider terms and retention choice before transmission.

## Scope

**Boundary** — Text import and guest asset metadata. Confirm paths and coordinate overlapping writes before editing.

**Out of scope** — Remote URL ingestion, audio and cloud storage.

## Acceptance and evidence

- [ ] Attach UTF-8 text and a timed subtitle file. Verify normalized content, cue order, source references and removal on request.
- [ ] Reject malformed cues, invalid encoding, oversized files or MIME mismatch without replacing existing context. Never send a file before consent.
- [ ] Verify the owning contracts and run applicable lint, type, test, build and secret checks. For visible changes check keyboard, focus, phone layout and reduced motion.

Evidence plan: Parser fixtures and phone upload and removal trace. Link redacted artifacts from the AC-019 PR below. Record commands or steps, inputs, tested SHA and expected versus actual behavior. Distinguish fixtures from live results. Any failed criterion or missing live prerequisite prevents acceptance.

## Execution record

- Owner and branch: Codex · `ac/AC-019-private-text-sources`
- Base and tested revisions: `1df53d3db31c051a382245f63af8a37957e0371b` plus this AC-019 source overlay (basic type integration)
- PR and artifacts: [branch](https://github.com/ThunderKhan/aftercut/tree/ac/AC-019-private-text-sources) · [UTF-8 and subtitle parser](../src/services/private-text.ts) · [private text editor](../src/browser/guest-text-sources.tsx)
- PASS — `tsc --noEmit --incremental false` and `git diff --check` on the pinned AC-018 checkout with the AC-019 overlay.
- NOT RUN — Fixture suite, browser reload/removal or malformed-source traces, touch/accessibility checks, full checks, or analysis; deferred to batch verification.
- Limitations and outstanding blockers: Text-only local input, max 128 KiB and six files. Standard numbered SubRip timing only. The form never performs analysis or transfer; remove-after-analysis is recorded for the later analysis flow, not simulated.
- Review and acceptance: Pending batch verification. Does not alter the P0 preview.
- Handoff: `readPrivateTextEvidence` exposes normalized passage spans and optional cue timing as private creator data. Do not transfer without separate consent and handling of the retention choice.

[Ticket rules](TICKET-RULES.md)
