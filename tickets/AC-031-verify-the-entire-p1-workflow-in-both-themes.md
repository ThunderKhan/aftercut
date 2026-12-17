# AC-031 — Verify the entire P1 workflow in both themes

- Status: OPEN
- Priority: P1
- Owner: Unassigned
- Blocked by: [AC-028](AC-028-choose-a-release-language-and-project-preferences.md) (language and preferences), [AC-029](AC-029-preview-spectrum-selections-through-release-lens.md) (preview controls), [AC-030](AC-030-inspect-the-release-passport-before-export.md) (Passport)
- Shared write scope: Workspace theme switch, responsive panel transitions and P1 QA
- Source: [13.ROADMAP.MD](../docs/13.ROADMAP.MD) T06, [03.PRD.MD](../docs/03.PRD.MD) R07, R08, R11, R14, [05.UI-UX.MD](../docs/05.UI-UX.MD), [06.QA.MD](../docs/06.QA.MD), [08.DESIGN.MD](../docs/08.DESIGN.MD)

## Outcome

Persist light and dark choices. Adapt three-panel desktop to stacked phone views with reachable controls, focus restoration, keyboard use and reduced motion. Check all P1 features together.

## Scope

**Boundary** — Workspace theme switch, responsive panel transitions and P1 QA. Confirm paths and coordinate overlapping writes before editing.

**Out of scope** — Auth preferences sync or public release.

## Acceptance and evidence

- [ ] Run a phone and desktop fixture from optional sources through Genome, locks, review, Lens and Passport. Toggle theme, reload, and verify contrast and matching capabilities.
- [ ] Fail on clipped actions, hidden warnings, lost edits, inaccessible focus, unreadable marks or outcomes dependent on animation.
- [ ] Verify the owning contracts and run applicable lint, type, test, build and secret checks. For visible changes check keyboard, focus, phone layout and reduced motion.

Evidence plan: Viewport matrix, accessibility report and interaction traces. Link redacted artifacts from the AC-031 PR below. Record commands or steps, inputs, tested SHA and expected versus actual behavior. Distinguish fixtures from live results. Any failed criterion or missing live prerequisite prevents acceptance.

## Execution record

The independently usable workspace preference is staged in [appearance source evidence](../docs/evidence/AC-031/STUDIO-APPEARANCE.MD). The end-to-end P1 acceptance remains open.

- Owner and branch: `ac/AC-031-studio-appearance` (isolated)
- Base and tested revisions: `13f78243e2bbb40f9aa8c4541cbf60131922f706`; no tested revision
- PR and artifacts: No PR; source and evidence only
- Checks: NOT RUN
- Limitations and outstanding blockers: AC-028/029/030 integrated acceptance and desktop/phone accessibility, theme, reload and reduced-motion checks remain pending.
- Review and acceptance: Pending
- Handoff: Verify merged source with the full P1 workflow in both themes before releasing dependents.

[Ticket rules](TICKET-RULES.md)
