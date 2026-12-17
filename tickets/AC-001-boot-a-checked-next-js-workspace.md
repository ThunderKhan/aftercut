# AC-001 — Boot a checked Next.js workspace

- Status: OPEN
- Priority: P0
- Owner: Unassigned
- Blocked by: None
- Shared write scope: Root manifest, lockfile, shell, CI
- Source: [13.ROADMAP.MD](../docs/13.ROADMAP.MD) T01, [03.PRD.MD](../docs/03.PRD.MD) R14, [04.TRD.MD](../docs/04.TRD.MD), [06.QA.MD](../docs/06.QA.MD), [14.DEPLOYMENT.MD](../docs/14.DEPLOYMENT.MD), [engineering baseline](../ENGINEERING.MD) and [ticket policy](TICKET-RULES.md)

## Outcome

Start a strict TypeScript App Router project with Tailwind, Motion, Zod, Vitest and Playwright. Separate browser, service and server modules. Pin runtime and dependencies, enforce the supported dependency and lockfile policy, ignore local secrets and document a cold start.

## Scope

**Boundary** — Root manifest, lockfile, shell, CI. Confirm paths and coordinate overlapping writes before editing.

**Out of scope** — Feature routes and inference.

## Acceptance and evidence

- [ ] From a clean checkout run the locked install, lint, typecheck, unit, browser smoke, build and secret scan in GitHub Actions. A local page responds with no credentials.
- [ ] Inject a synthetic forbidden server import and a fake secret in disposable fixtures. Both checks must fail without printing the value.
- [ ] Verify the owning contracts and run applicable lint, type, test, build and secret checks. For visible changes check keyboard, focus, phone layout and reduced motion.

Evidence plan: Clean install log and failing guard examples. Link redacted artifacts from the AC-001 PR below. Record commands or steps, inputs, tested SHA and expected versus actual behavior. Distinguish fixtures from live results. Any failed criterion or missing live prerequisite prevents acceptance.

## Execution record

- Owner and branch: Unassigned
- Base and tested revisions: Not started
- PR and artifacts: Not opened
- Checks: NOT RUN
- Limitations and outstanding blockers: Verify prerequisites and external access at pickup.
- Review and acceptance: Pending
- Handoff: Verify the merged behavior before releasing dependents.

[Ticket rules](TICKET-RULES.md)
