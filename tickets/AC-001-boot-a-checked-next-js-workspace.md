# AC-001 — Boot a checked Next.js workspace

- Status: DONE
- Priority: P0
- Owner: JARVIS
- Blocked by: None
- Shared write scope: Root manifest, lockfile, shell, CI
- Source: [13.ROADMAP.MD](../docs/13.ROADMAP.MD) T01, [03.PRD.MD](../docs/03.PRD.MD) R14, [04.TRD.MD](../docs/04.TRD.MD), [06.QA.MD](../docs/06.QA.MD), [14.DEPLOYMENT.MD](../docs/14.DEPLOYMENT.MD), [engineering baseline](../ENGINEERING.MD) and [ticket policy](TICKET-RULES.md)

## Outcome

Start a strict TypeScript App Router project with Tailwind, Motion, Zod, Vitest and Playwright. Separate browser, service and server modules. Pin runtime and dependencies, enforce the supported dependency and lockfile policy, ignore local secrets and document a cold start.

## Scope

**Boundary** — Root manifest, lockfile, shell, CI. Confirm paths and coordinate overlapping writes before editing.

**Out of scope** — Feature routes and inference.

## Acceptance and evidence

- [x] From a clean checkout run the locked install, lint, typecheck, unit, browser smoke, build and secret scan in GitHub Actions. A local page responds with no credentials.
- [x] Inject a synthetic forbidden server import and a fake secret in disposable fixtures. Both checks must fail without printing the value.
- [x] Verify the owning contracts and run applicable lint, type, test, build and secret checks. For visible changes check keyboard, focus, phone layout and reduced motion.

Evidence plan: Clean install log and failing guard examples. Link redacted artifacts from the AC-001 PR below. Record commands or steps, inputs, tested SHA and expected versus actual behavior. Distinguish fixtures from live results. Any failed criterion or missing live prerequisite prevents acceptance.

## Execution record

- Owner and branch: JARVIS, `ac/AC-001-workspace`.
- Base and tested revisions: main `38f7b75859a12b7f0845b30b831dc629af6146b3`; implementation `5af182ce2fdee213e6ac787686da68d12dd4aab6`. See the PR checks for the latest revision including setup notes and the footer SVG fix.
- PR and artifacts: [#6](https://github.com/ThunderKhan/aftercut/pull/6), [clean CI run](https://github.com/ThunderKhan/aftercut/actions/runs/49985104304), [public shell screenshots](https://github.com/ThunderKhan/aftercut/actions/runs/49985104304/artifacts/17084254858) (seven-day retention).
- Checks: PASS — `npm ci --no-audit --no-fund` then `npm run check` passed locally and in Actions: dependency, secret and import guards, lint, strict typecheck, 5 Vitest tests, production build and 2 Chromium tests. The production root served without credentials at 1440×900 and 375×812. Tab showed focus, Enter expanded and Space closed the outline. No horizontal overflow or displaced footer; phone motion reduced. Replaced a missing arrow glyph with an inline SVG and confirmed it in the phone screenshot.
- Negative evidence: disposable fixtures for an assigned synthetic key and a server re-export reachable from the browser both exited 1 as expected. Neither printed source values. Also rejected a dynamic server import, floating dependency and missing integrity. No real credentials or inference used.
- Limitations and outstanding blockers: heuristic text scan, not Git history or binary inspection. No feature routes or deployment.
- Review and acceptance: Independent implementation review passed. Ayan accepted AC-001 on 2026-12-18. [PR #6](https://github.com/ThunderKhan/aftercut/pull/6) merged at `ec067ddfa6fa4c303cbe489cdbcd92d4ddea1ce2`; [integrated main checks](https://github.com/ThunderKhan/aftercut/actions/runs/50100716745) passed at `db6959b3c508398c17dc3f12ab8c676dd7ea60b3`.
- Handoff: Treat AC-001 as DONE once this tracker correction merges. Dependent tickets still require their own evidence.

[Ticket rules](TICKET-RULES.md)
