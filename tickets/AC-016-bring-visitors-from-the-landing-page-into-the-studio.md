# AC-016 — Bring visitors from the landing page into the studio

- Status: IN_PROGRESS
- Priority: P0
- Owner: Codex
- Blocked by: [AC-015](AC-015-open-a-labelled-offline-release-example.md) (labelled demo and artwork)
- Shared write scope: Landing, navigation, footer and responsive motion
- Source: [13.ROADMAP.MD](../docs/13.ROADMAP.MD) T03, [03.PRD.MD](../docs/03.PRD.MD) R01, R14, [05.UI-UX.MD](../docs/05.UI-UX.MD), [08.DESIGN.MD](../docs/08.DESIGN.MD)

## Outcome

Compose an original Aftercut narrative for filmmakers, musicians and teams. Carry over Tempo’s spacious hero, art direction, restrained entrances and reversible hover. Use Aftercut cream, orange, single-family display and oversized footer. Inspect the preserved reference at desktop and phone sizes, then compare two iterations of original campaign imagery, display rhythm and motion in the rendered layout.

## Scope

**Boundary** — Landing, navigation, footer and responsive motion. Confirm paths and coordinate overlapping writes before editing.

**Out of scope** — Pricing, a clone of Tempo or a disconnected mockup.

## Acceptance and evidence

- [ ] From / open the real studio and sample through separate working CTAs. Inspect the illustrated brief-to-kit example, sticky header, mobile menu, focus return and alternate reduced-motion behavior.
- [ ] No fictitious metrics, broken links, blocked keyboard path, clipped phone controls or concealed content with motion disabled. Check hover interruption and reverse scroll.
- [ ] Verify the owning contracts and run applicable lint, type, test, build and secret checks. For visible changes check keyboard, focus, phone layout and reduced motion.

Evidence plan: Desktop, tablet and phone renders plus keyboard and animation trace. Link redacted artifacts from the AC-016 PR below. Record commands or steps, inputs, tested SHA and expected versus actual behavior. Distinguish fixtures from live results. Any failed criterion or missing live prerequisite prevents acceptance.

## Execution record

- Owner and branch: Codex on `ac/AC-016-landing`.
- Base and tested revisions: `a0f79083311aa12a8a80203c1462ce9f68dccaa7` (AC-015 staging) → NOT RUN.
- PR and artifacts: PR not opened; [reference review, original artwork and deferred verification plan](../evidence/ac-016/README.md).
- Checks: NOT RUN — combined lint, typecheck, build, browser, secret and visual verification deferred. Archived Tempo desktop and phone references reviewed only. No live provider calls or deployment.
- Limitations and outstanding blockers: AC-015 integrated acceptance remains pending. AC-001 placeholder smoke assertions must be aligned to the landing in combined verification. No claim of live studio generation.
- Review and acceptance: Pending; no acceptance boxes checked.
- Handoff: Verify the demo prerequisite, route CTAs and actual responsive renders before releasing downstream tickets.

[Ticket rules](TICKET-RULES.md)
