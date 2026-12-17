# AC-008 — Resolve authentic AI identity locally

- Status: IN_REVIEW
- Priority: P0
- Owner: Codex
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

- Owner and branch: Codex on `ac/AC-008-identity`
- Base and tested revisions: Stacked on `5af182ce2fdee213e6ac787686da68d12dd4aab6` (AC-001), not merged. The draft head is the execution revision.
- PR and artifacts: Stacked draft; [provenance and reproduction](../docs/evidence/AC-008/README.md).
- Checks: PASS — offline virtual TypeScript and ESLint (7 files), 5 in-memory fixture checks, React server-rendered markup and 8 local SVG elements. NOT RUN — the integrated Next.js production browser flow, full workspace checks and screenshots await CI or writable runner.
- Limitations and outstanding blockers: Preview is offline, not a provider selector or activation. Unpermitted marks use neutral SVGs. Existing AC-001 acceptance and independent browser evidence still required.
- Review and acceptance: Pending as part of the final batch; no merge.
- Handoff: Verify the integrated behavior before releasing dependents.

[Ticket rules](TICKET-RULES.md)
