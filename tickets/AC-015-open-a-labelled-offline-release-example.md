# AC-015 — Open a labelled offline release example

- Status: IN_PROGRESS
- Priority: P0
- Owner: Codex
- Blocked by: [AC-012](AC-012-recover-a-failed-generation-without-duplicating-work.md) (guest release workflow)
- Shared write scope: Demo route and fictional media set
- Source: [13.ROADMAP.MD](../docs/13.ROADMAP.MD) T03, [03.PRD.MD](../docs/03.PRD.MD) R01, R14, [05.UI-UX.MD](../docs/05.UI-UX.MD), [06.QA.MD](../docs/06.QA.MD), [08.DESIGN.MD](../docs/08.DESIGN.MD), [12.SECURITY.MD](../docs/12.SECURITY.MD)

## Outcome

The standalone sample route described below is historical. The current [public UX](../docs/05.UI-UX.MD) allows one labeled preview on the landing page, not a separate sample route. This scope update does not claim acceptance.

Create coordinated original film and music artwork with a reusable visual direction, descriptive alternatives and documented generation, license, dimensions and responsive crops. Bind fictional examples to /demo. Generate film and music concepts, inspect alternatives, refine weak crops and verify their optimized versions in the actual layout.

## Scope

**Boundary** — Demo route and fictional media set. Confirm paths and coordinate overlapping writes before editing.

**Out of scope** — Live inference or provider logo generation.

## Acceptance and evidence

- [ ] With provider traffic denied, open the labelled sample, switch projects and inspect populated metadata and local artwork. Keep the sample distinct from real user projects.
- [ ] No API call, fake progress, testimonial or implicit project replacement. Test image failure, reduced motion and small-screen legibility.
- [ ] Verify the owning contracts and run applicable lint, type, test, build and secret checks. For visible changes check keyboard, focus, phone layout and reduced motion.

Evidence plan: Optimized media manifest, selection rationale, network trace and screenshots. Link redacted artifacts from the AC-015 PR below. Record commands or steps, inputs, tested SHA and expected versus actual behavior. Distinguish fixtures from live results. Any failed criterion or missing live prerequisite prevents acceptance.

## Execution record

- Owner and branch: Codex on `ac/AC-015-offline-demo`.
- Base and tested revisions: `61943f059fb77b2be67fad18b14a538ffa2d2ab0` → NOT RUN on staging branch.
- PR and artifacts: PR not opened; [fictional media manifest and verification plan](../evidence/ac-015/README.md).
- Checks: NOT RUN — browser, build, lint, type, test and secret checks deferred to end-of-batch verification. No live provider or hosting calls.
- Limitations and outstanding blockers: AC-012 remains a prerequisite for integrated acceptance. Local artwork failure, keyboard and responsive behavior are not yet verified.
- Review and acceptance: Pending; no acceptance boxes checked.
- Handoff: Run the combined checks in the evidence plan before opening the downstream AC-016 gate.

[Ticket rules](TICKET-RULES.md)
