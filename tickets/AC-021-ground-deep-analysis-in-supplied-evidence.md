# AC-021 — Ground Deep analysis in supplied evidence

- Status: OPEN
- Priority: P1
- Owner: Unassigned
- Blocked by: [AC-019](AC-019-read-private-txt-and-srt-sources.md) (normalized text cues), [AC-020](AC-020-extract-an-artwork-palette-locally.md) (validated artwork)
- Shared write scope: POST /api/context, Deep analysis and Evidence Lens
- Source: [13.ROADMAP.MD](../docs/13.ROADMAP.MD) T04, [03.PRD.MD](../docs/03.PRD.MD) R02, R04, R12, [05.UI-UX.MD](../docs/05.UI-UX.MD), [10.CONTRACTS.MD](../docs/10.CONTRACTS.MD), [11.AI-PIPELINE.MD](../docs/11.AI-PIPELINE.MD), [12.SECURITY.MD](../docs/12.SECURITY.MD)

## Outcome

Generate a versioned context from normalized inputs. Display facts with resolvable source references, visual observations, themes, tone, audience hypotheses, constraints, palette and unknowns separately.

## Scope

**Boundary** — POST /api/context, Deep analysis and Evidence Lens. Confirm paths and coordinate overlapping writes before editing.

**Out of scope** — Applying editorial review or silent text fallback.

## Acceptance and evidence

- [ ] Run text-only and consented vision fixtures plus a bounded real supported-model probe. Follow a fact to a cue, and distinguish a palette observation from inference. Cache by owner, input revision and capability.
- [ ] Reject unknown evidence IDs and cross-owner reuse. Require explicit consent to downgrade unsupported vision. A failed analysis leaves inputs intact.
- [ ] Verify the owning contracts and run applicable lint, type, test, build and secret checks. For visible changes check keyboard, focus, phone layout and reduced motion.

Evidence plan: Source mapping and cache isolation tests, live capability result and rendered report. Link redacted artifacts from the AC-021 PR below. Record commands or steps, inputs, tested SHA and expected versus actual behavior. Distinguish fixtures from live results. Any failed criterion or missing live prerequisite prevents acceptance.

## Execution record

- Owner and branch: Unassigned
- Base and tested revisions: Not started
- PR and artifacts: Not opened
- Checks: NOT RUN
- Limitations and outstanding blockers: Verify prerequisites and external access at pickup.
- Review and acceptance: Pending
- Handoff: Verify the merged behavior before releasing dependents.

[Ticket rules](TICKET-RULES.md)
