# AC-011 — Generate a real guest Quick kit

- Status: IN_PROGRESS
- Priority: P0
- Owner: JARVIS
- Blocked by: [AC-010](AC-010-create-and-reopen-a-guest-project.md) (local project and input revision)
- Shared write scope: POST /api/generate, first adapter, project result
- Source: [13.ROADMAP.MD](../docs/13.ROADMAP.MD) T02, [03.PRD.MD](../docs/03.PRD.MD) R02, R03, R12, R14, [04.TRD.MD](../docs/04.TRD.MD), [05.UI-UX.MD](../docs/05.UI-UX.MD), [10.CONTRACTS.MD](../docs/10.CONTRACTS.MD), [11.AI-PIPELINE.MD](../docs/11.AI-PIPELINE.MD), [12.SECURITY.MD](../docs/12.SECURITY.MD), [14.DEPLOYMENT.MD](../docs/14.DEPLOYMENT.MD)

## Outcome

Send a validated guest topic through one managed generation call with a versioned prompt. Bind anonymous session, origin, quotas and expected revision. Persist valid results with actual provider, model, latency and usage when supplied.

## Scope

**Boundary** — POST /api/generate, first adapter, project result. This local-only slice covers the guest Quick panel and IndexedDB kit persistence; the live route and provider adapter remain deferred.

**Out of scope** — Deep analysis, silent provider switching and fabricated fallback.

## Acceptance and evidence

- [ ] Run an authorized bounded live topic through /studio/new. Show real stages, host and family marks, five strategies with rationale, description, hashtags and separate tags. Reopen the kit offline.
- [ ] Reject invalid payload, unsupported model, malicious topic instructions and ungrounded credits or links. Never expose credentials in client bundles, telemetry or upstream errors.
- [ ] Verify the owning contracts and run applicable lint, type, test, build and secret checks. For visible changes check keyboard, focus, phone layout and reduced motion.

Evidence plan: One redacted live request trace, rendered kit and deterministic CI contract cases. Link redacted artifacts from the AC-011 PR below. Record commands or steps, inputs, tested SHA and expected versus actual behavior. Distinguish fixtures from live results. Any failed criterion or missing live prerequisite prevents acceptance.

## Execution record

- Owner and branch: JARVIS, `ac/AC-011-quick-fixture`
- Base and checked revision: AC-010 `fd1eb7cb6500bec3e6088f1244955d67b63d38ab`, plus this branch’s local fixture patch.
- PR and artifacts: No PR opened while test execution is deferred.
- Checks: PASS for local static TypeScript (`tsc --noEmit --incremental false`) and `git diff --check`. Unit, browser, build and live checks NOT RUN per owner.
- Limitations and outstanding blockers: This slice is a browser-only sample using Aftercut templates, not AI output. It links a versioned local fixture to the current IndexedDB guest project, keeps previous data on write failure, and does not contact a provider. Whole-app offline reload, live acceptance, provider telemetry, output quality and quota evidence remain unverified.
- Review and acceptance: Deferred; all live acceptance criteria remain unchecked.
- Handoff: In the integrated final verification pass, use a fictional topic to create a sample, reopen it, then verify stale revision rejection, old database upgrade, delete cleanup, keyboard/mobile behavior and no inference requests. Qualify the separate live path before live acceptance.

[Ticket rules](TICKET-RULES.md)
