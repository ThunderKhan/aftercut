# AC-007 — Prove typography and focus on the studio entry

- Status: IN_REVIEW
- Priority: P0
- Owner: Codex
- Blocked by: [AC-001](AC-001-boot-a-checked-next-js-workspace.md) (renderable shell)
- Shared write scope: Font files, design tokens, global styles
- Source: [13.ROADMAP.MD](../docs/13.ROADMAP.MD) T01, [03.PRD.MD](../docs/03.PRD.MD) R11, R14, [05.UI-UX.MD](../docs/05.UI-UX.MD), [08.DESIGN.MD](../docs/08.DESIGN.MD)

## Outcome

Verify the license of an open-source grotesque, test the approved scale and warm palette with responsive header, action and text-input states. Preserve Tempo’s editorial rhythm within Aftercut design authority.

## Scope

**Boundary** — Font files, design tokens, global styles. Confirm paths and coordinate overlapping writes before editing.

**Out of scope** — Full landing page or application theme switching.

## Acceptance and evidence

- [x] Render 72px display at desktop and 40px at phone scale with usable focus rings and keyboard order. Provide tested contrast-safe label treatments and dark workspace primitives.
- [x] Reject clipped focus, remote font dependence and normal text below 4.5 to 1, including white over the default orange. Reduced motion must leave the content readable.
- [x] Verify the owning contracts and run applicable lint, type, test, build and secret checks. For visible changes check keyboard, focus, phone layout and reduced motion.

Evidence plan: Phone and desktop specimens, font license and contrast calculations. Link redacted artifacts from the AC-007 PR below. Record commands or steps, inputs, tested SHA and expected versus actual behavior. Distinguish fixtures from live results. Any failed criterion or missing live prerequisite prevents acceptance.

## Execution record

- Owner and branch: Codex on `ac/AC-007-studio-entry`.
- Base and tested revisions: `5af182ce2fdee213e6ac787686da68d12dd4aab6` → `d9e1dddafafe59f45c763bd67afb1c41098293e6` (implementation, tests and evidence).
- PR and artifacts: [PR #9](https://github.com/ThunderKhan/aftercut/pull/9); [source, verification and screenshots](../evidence/ac-007/README.md).
- PASS: Locked `npm ci --offline --no-audit --no-fund`, dependency/boundary/secret checks, ESLint, TypeScript, production build, 5 unit tests and 6 Playwright cases. Node 24.24.0, Playwright 1.66.0, Chromium 158; 320/390/768/1440 px checked.
- PASS: 72/60/40/40 px tested typography; same-origin Inter, real keyboard navigation and focus rings, ≥4.5:1 text contrast, reduced-motion rendering, original home smoke checks.
- NOT RUN: Cross-browser, hardware phone and screen-reader checks. This is a static design specimen; no generation, persistence or theme switching.
- Review and acceptance: Await integration review; not merged.
- Handoff: Recheck the exact integrated revision before opening AC-009.

[Ticket rules](TICKET-RULES.md)
