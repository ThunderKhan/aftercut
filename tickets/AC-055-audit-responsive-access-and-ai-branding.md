# AC-055 — Audit responsive access and AI branding

- Status: OPEN
- Priority: P2
- Owner: Unassigned
- Blocked by: [AC-016](AC-016-bring-visitors-from-the-landing-page-into-the-studio.md) (public entry), [AC-046](AC-046-manage-profile-and-delete-an-account-safely.md) (profile), [AC-047](AC-047-persist-workspace-settings-with-visible-consequences.md) (settings), [AC-048](AC-048-publish-a-searchable-in-app-guide.md) (public docs), [AC-051](AC-051-deliver-pdf-and-verify-six-passport-outputs.md) (full export UI)
- Shared write scope: Accessibility regression and identity acceptance
- Source: [13.ROADMAP.MD](../docs/13.ROADMAP.MD) T12, [03.PRD.MD](../docs/03.PRD.MD) R01, R07, R11, R12, R13, R14, [05.UI-UX.MD](../docs/05.UI-UX.MD), [06.QA.MD](../docs/06.QA.MD), [08.DESIGN.MD](../docs/08.DESIGN.MD), [11.AI-PIPELINE.MD](../docs/11.AI-PIPELINE.MD)

## Outcome

Exercise the landing, studio, login, profile, settings, history, docs and downloads with desktop and phone layouts, keyboard, contrast, focus restoration, reduced motion and both workspace themes.

## Scope

**Boundary** — Accessibility regression and identity acceptance. Confirm paths and coordinate overlapping writes before editing.

**Out of scope** — A new visual direction.

## Acceptance and evidence

- [ ] Check each enabled provider and model in selectors, key controls, generation, processing, history, provenance and docs. Verify authentic local SVG, correct host and developer, variant, dimensions and accessible name.
- [ ] Run unknown and missing asset cases. Fail on remote marks, raster replacements, hidden controls, broken links, private sample data or unlabelled offline results.
- [ ] Reproduce failures by browser, input modality, viewport and theme. Check live layout with fixture data and a denied remote logo request.

Evidence plan: Viewport contact sheet, network assertions, keyboard evidence and automated scan with manual findings. Link redacted artifacts from the AC-055 PR below. Record commands or steps, inputs, tested SHA and expected versus actual behavior. Distinguish fixtures from live results. Any failed criterion or missing live prerequisite prevents acceptance.

## Execution record

- Owner and branch: Unassigned
- Base and tested revisions: Not started
- PR and artifacts: Not opened
- Checks: NOT RUN
- Limitations and outstanding blockers: Verify prerequisites and external access at pickup.
- Review and acceptance: Pending
- Handoff: Verify the merged behavior before releasing dependents.

[Ticket rules](TICKET-RULES.md)
