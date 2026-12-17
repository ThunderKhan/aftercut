# AC-020 — Extract an artwork palette locally

- Status: OPEN
- Priority: P1
- Owner: Unassigned
- Blocked by: [AC-018](AC-018-attach-optional-release-context.md) (asset source boundary)
- Shared write scope: Artwork input, image normalization and palette
- Source: [13.ROADMAP.MD](../docs/13.ROADMAP.MD) T04, [03.PRD.MD](../docs/03.PRD.MD) R01, R04, R12, [05.UI-UX.MD](../docs/05.UI-UX.MD), [10.CONTRACTS.MD](../docs/10.CONTRACTS.MD), [11.AI-PIPELINE.MD](../docs/11.AI-PIPELINE.MD), [12.SECURITY.MD](../docs/12.SECURITY.MD)

## Outcome

Validate supported poster or cover bytes, decoded pixel budget and MIME, resize, remove private metadata and show a deterministic local palette. Explain retention and provider terms before any transfer.

## Scope

**Boundary** — Artwork input, image normalization and palette. Confirm paths and coordinate overlapping writes before editing.

**Out of scope** — Vision inference and public hosting.

## Acceptance and evidence

- [ ] Use a licensed two-color image. Verify representative swatches, removal and reload behavior without model calls. Confirm delete-after-analysis and retain-until-delete behavior.
- [ ] Corrupt, huge, mislabeled or active content fails safely. Inspect requests and storage for original metadata, unauthorized transfer or public URLs.
- [ ] Verify the owning contracts and run applicable lint, type, test, build and secret checks. For visible changes check keyboard, focus, phone layout and reduced motion.

Evidence plan: Image fixtures, palette assertions and storage inspection. Link redacted artifacts from the AC-020 PR below. Record commands or steps, inputs, tested SHA and expected versus actual behavior. Distinguish fixtures from live results. Any failed criterion or missing live prerequisite prevents acceptance.

## Execution record

- Owner and branch: Unassigned
- Base and tested revisions: Not started
- PR and artifacts: Not opened
- Checks: NOT RUN
- Limitations and outstanding blockers: Verify prerequisites and external access at pickup.
- Review and acceptance: Pending
- Handoff: Verify the merged behavior before releasing dependents.

[Ticket rules](TICKET-RULES.md)
