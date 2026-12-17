# AC-019 — Read private TXT and SRT sources

- Status: OPEN
- Priority: P1
- Owner: Unassigned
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

- Owner and branch: Unassigned
- Base and tested revisions: Not started
- PR and artifacts: Not opened
- Checks: NOT RUN
- Limitations and outstanding blockers: Verify prerequisites and external access at pickup.
- Review and acceptance: Pending
- Handoff: Verify the merged behavior before releasing dependents.

[Ticket rules](TICKET-RULES.md)
