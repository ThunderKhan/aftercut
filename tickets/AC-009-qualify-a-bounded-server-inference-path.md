# AC-009 — Qualify a bounded server inference path

- Status: BLOCKED
- Priority: P0
- Owner: JARVIS
- Blocked by: [AC-002](AC-002-verify-zero-cost-hosting-and-runtime-limits.md) (hosting ceilings), [AC-003](AC-003-prove-one-managed-provider-can-return-a-real-kit.md) (verified free model), [AC-004](AC-004-establish-youtube-metadata-rules.md) (output boundaries), [AC-005](AC-005-reject-invalid-ticket-graphs-in-ci.md) (checked delivery lane), [AC-006](AC-006-round-trip-a-versioned-release-contract.md) (versioned exchange), [AC-007](AC-007-prove-typography-and-focus-on-the-studio-entry.md) (accessible status states), [AC-008](AC-008-resolve-authentic-ai-identity-locally.md) (identity resolver)
- Shared write scope: T01 acceptance, server configuration and quota limits
- Source: [13.ROADMAP.MD](../docs/13.ROADMAP.MD) T01, [03.PRD.MD](../docs/03.PRD.MD) R02, R12, R14, [04.TRD.MD](../docs/04.TRD.MD), [06.QA.MD](../docs/06.QA.MD), [10.CONTRACTS.MD](../docs/10.CONTRACTS.MD), [11.AI-PIPELINE.MD](../docs/11.AI-PIPELINE.MD), [12.SECURITY.MD](../docs/12.SECURITY.MD), [14.DEPLOYMENT.MD](../docs/14.DEPLOYMENT.MD)

## Outcome

Reconcile probe evidence into numeric byte, token, daily, concurrency, timeout and retry ceilings. Confirm server-only configuration and typed provider identity before opening guest or cloud work.

## Scope

**Boundary** — T01 acceptance, server configuration and quota limits. Confirm paths and coordinate overlapping writes before editing.

**Out of scope** — Serving a production generation route.

## Acceptance and evidence

- [ ] Exercise a fictional request through the agreed boundary harness, reconcile the measured provider and host limits, and document safe defaults and the integrated T01 check results.
- [ ] Oversize, missing configuration, an incompatible model and quota exhaustion must fail closed with zero outbound calls. Leave T01 unaccepted if real probe evidence is missing.
- [ ] Verify the owning contracts and run applicable lint, type, test, build and secret checks. For visible changes check keyboard, focus, phone layout and reduced motion.

Evidence plan: Bounded harness transcript, redacted configuration table and integrated check links. Link redacted artifacts from the AC-009 PR below. Record commands or steps, inputs, tested SHA and expected versus actual behavior. Distinguish fixtures from live results. Any failed criterion or missing live prerequisite prevents acceptance.

## Local development lane (not T01 acceptance)

The owner authorized building locally before hosting and managed-inference verification. The server-only `exchangeLocalRelease` seam validates the versioned request, owner and revision using AC-006; a valid request then receives `UNAVAILABLE` without a retry. The wrapper has no provider or credentials, no configurable endpoint and no activation switch. With this gate, outbound provider requests, admitted inference, and retries are all zero. No production generation route or substitute successful kit is shipped.

The local lane lets dependent offline behavior be staged and exercised with deterministic test fixtures or explicitly labeled samples. It does not remove dependency edges, prove production inference, set measured host or provider ceilings, authorize deployment or spend, or accept T01, AC-011, or P0. AC-002 and AC-003 still require eligible, authorized live evidence. The live path must fail closed for oversize, missing configuration, incompatible model, and exhausted budget; set numerical limits only from actual host/provider proof and require affirmative authorization before enabling any call.

## Execution record

- Owner and branch: JARVIS on `ac/AC-009-local-policy`.
- Base and tested revisions: Local staged changes on combined AC-001 and AC-005–008 snapshot `52d732940886206139e8ea4af79672537327d29d`.
- PR and artifacts: Local staging only; focused evidence in `tests/local-inference.test.ts`.
- PASS: Final version focused Vitest 29/29 (two local-policy tests and unchanged AC-006), import boundary guard, and zero fetches for valid, invalid, unsupported-selection, stale and unauthorized inputs. Prior wrapper revision also passed typecheck, targeted lint, ticket graph (65 tickets / 99 edges, parser 20/20) and secret scan.
- NOT RUN: Additional optional reruns, production build, browser checks and live host/provider verification are deferred per owner direction. No live or paid action.
- Limitations and outstanding blockers: No authorized hosting target with verified free capacity or live approved provider result. No production budgets or provider admission until both are proven.
- Review and acceptance: Pending
- Handoff: Continue staging offline app behavior under the owner's local-first authorization; do not mark T01 accepted or enable live traffic until its existing checks pass.

[Ticket rules](TICKET-RULES.md)
