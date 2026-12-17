# AC-008 — Resolve authentic AI identity locally

- Status: OPEN
- Priority: P0
- Owner: Unassigned
- Blocked by: [AC-001](AC-001-boot-a-checked-next-js-workspace.md) (component and test runtime)
- Shared write scope: Provider registry identity fields, SVG ingestion and component
- Source: [13.ROADMAP.MD](../docs/13.ROADMAP.MD) T01, [03.PRD.MD](../docs/03.PRD.MD) R12, R14, [04.TRD.MD](../docs/04.TRD.MD), [05.UI-UX.MD](../docs/05.UI-UX.MD), [06.QA.MD](../docs/06.QA.MD), [08.DESIGN.MD](../docs/08.DESIGN.MD), [11.AI-PIPELINE.MD](../docs/11.AI-PIPELINE.MD), [12.SECURITY.MD](../docs/12.SECURITY.MD)

## Outcome

Model host, developer and family separately with stable IDs. Bundle licensed, sanitized SVG marks and provenance. Preserve original proportions, variant and accessible names. Record source, license, sanitization and attribution. Do not redraw or generate vendor marks.

## Scope

**Boundary** — Provider registry identity fields, SVG ingestion and component. Confirm paths and coordinate overlapping writes before editing.

**Out of scope** — Provider activation or generated third-party marks.

## Acceptance and evidence

- [ ] Render a hosted third-party model with exact host and model labels across both themes. Resolve absent family art to developer or neutral SVG plus text.
- [ ] Reject scripts, active or external references, arbitrary URLs, raster and invented logos. Test an unknown model and assert zero remote logo requests.
- [ ] Verify the owning contracts and run applicable lint, type, test, build and secret checks. For visible changes check keyboard, focus, phone layout and reduced motion.

Evidence plan: Asset manifest, sanitizer tests and two-theme render. Link redacted artifacts from the AC-008 PR below. Record commands or steps, inputs, tested SHA and expected versus actual behavior. Distinguish fixtures from live results. Any failed criterion or missing live prerequisite prevents acceptance.

## Execution record

- Owner and branch: Unassigned
- Base and tested revisions: Not started
- PR and artifacts: Not opened
- Checks: NOT RUN
- Limitations and outstanding blockers: Verify prerequisites and external access at pickup.
- Review and acceptance: Pending
- Handoff: Verify the merged behavior before releasing dependents.

[Ticket rules](TICKET-RULES.md)
