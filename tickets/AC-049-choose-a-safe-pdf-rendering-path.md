# AC-049 — Choose a safe PDF rendering path

- Status: OPEN
- Priority: P2
- Owner: Unassigned
- Blocked by: [AC-031](AC-031-verify-the-entire-p1-workflow-in-both-themes.md) (P1 projection and layouts), [AC-034](AC-034-compare-releases-and-fork-the-chosen-version.md) (rich revision source)
- Shared write scope: PDF runtime choice and export probes
- Source: [13.ROADMAP.MD](../docs/13.ROADMAP.MD) T11, [03.PRD.MD](../docs/03.PRD.MD) R08, [04.TRD.MD](../docs/04.TRD.MD), [06.QA.MD](../docs/06.QA.MD), [10.CONTRACTS.MD](../docs/10.CONTRACTS.MD), [12.SECURITY.MD](../docs/12.SECURITY.MD), [14.DEPLOYMENT.MD](../docs/14.DEPLOYMENT.MD)

## Outcome

Compare a minimal compatible client or server renderer against the host limits, privacy rules, font license and multilingual page flow. Bound runtime, memory and document size.

## Scope

**Boundary** — PDF runtime choice and export probes. Confirm paths and coordinate overlapping writes before editing.

**Out of scope** — Permanent infrastructure or enabling an unproven library.

## Acceptance and evidence

- [ ] Render a long licensed synthetic approved kit with multiple scripts, links and page breaks. Measure the result and inspect extracted text and actual pages.
- [ ] Reject external fetches, unsafe markup, missing glyphs, truncation, private sentinels or a runtime that exceeds verified free limits. Record unresolved constraints.
- [ ] Record dated sources, versions and measured observations separately from estimates. Leave unverified capabilities disabled.

Evidence plan: Reproducible PDF fixture, visual inspection and resource measurements. Link redacted artifacts from the AC-049 PR below. Record commands or steps, inputs, tested SHA and expected versus actual behavior. Distinguish fixtures from live results. Any failed criterion or missing live prerequisite prevents acceptance.

## Execution record

- Owner and branch: Unassigned
- Base and tested revisions: Not started
- PR and artifacts: Not opened
- Checks: NOT RUN
- Limitations and outstanding blockers: Verify prerequisites and external access at pickup.
- Review and acceptance: Pending
- Handoff: Verify the merged behavior before releasing dependents.

### Source comparison

- [Renderer and font comparison](../docs/evidence/AC-049/PDF-RENDER-BOUNDARIES.md) records official sources, a candidate for later evaluation, and why browser print is not a file artifact.
- NOT RUN — no PDF rendered, font embedded, text extracted or browser/resource limit measured. The renderer gate remains open.

[Ticket rules](TICKET-RULES.md)
