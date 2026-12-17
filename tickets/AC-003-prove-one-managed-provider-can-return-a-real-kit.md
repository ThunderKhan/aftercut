# AC-003 — Prove one managed provider can return a real kit

- Status: BLOCKED
- Priority: P0
- Owner: Codex
- Blocked by: None
- Shared write scope: Provider capability evidence and cost policy
- Source: [13.ROADMAP.MD](../docs/13.ROADMAP.MD) T01, [03.PRD.MD](../docs/03.PRD.MD) R02, R03, R12, [07.DECISIONS.MD](../docs/07.DECISIONS.MD), [11.AI-PIPELINE.MD](../docs/11.AI-PIPELINE.MD), [12.SECURITY.MD](../docs/12.SECURITY.MD), [14.DEPLOYMENT.MD](../docs/14.DEPLOYMENT.MD)

## Outcome

Check Gemini, Groq and OpenRouter candidates against official model listings, free quotas and data terms. Select one eligible text model and set an explicit no-charge probe budget before calling it.

## Scope

**Boundary** — Provider capability evidence and cost policy. Confirm paths and coordinate overlapping writes before editing.

**Out of scope** — Adding production adapters or evaluating all models.

## Acceptance and evidence

- [ ] With an authorized server credential send one fictional topic to the approved fixed endpoint. Record actual model ID, structured response validity, latency, usage if returned, quota and data handling.
- [x] An absent key, unclear charge, unsupported schema or unverified ID blocks live acceptance. Never substitute a fixture or try a paid fallback.
- [x] Record dated sources, versions and measured observations separately from estimates. Leave unverified capabilities disabled.

Evidence plan: Redacted live response shape and dated model and limits table. Link redacted artifacts from the AC-003 PR below. Record commands or steps, inputs, tested SHA and expected versus actual behavior. Distinguish fixtures from live results. Any failed criterion or missing live prerequisite prevents acceptance.

## Execution record

- Owner and branch: Codex on `ac/AC-003-provider`
- Base and tested revisions: `38f7b75859a12b7f0845b30b831dc629af6146b3` → `d501cd304edf5e695cb41cf1460480ab4c8195cd` (clean Git archive, Node 24.22.3).
- PR and artifacts: [Draft #4](https://github.com/ThunderKhan/aftercut/pull/4), [dated comparison, budget and reproduction commands](../docs/evidence/AC-003/README.md), [isolated probe](../docs/evidence/AC-003/probe.mjs), [offline tests](../docs/evidence/AC-003/probe.test.mjs).
- Checks: PASS — `node --test docs/evidence/AC-003/probe.test.mjs` (3/3 synthetic), both CLI gates exited 1 as expected (NO_OPT_IN and NO_KEY), both scripts passed `node --check`. PASS — 19 official URLs returned HTTP 200, local links resolved, targeted key-pattern scan and `git diff --check` clean. NOT RUN — application lint, typecheck, integration, E2E, build and full secret scan unavailable on this base.
- Limitations and outstanding blockers: BLOCKED — no authorized server key. Groq lists `openai/gpt-oss-20b`, but the actual account's free tier, available limits, eligibility and retention settings remain unconfirmed. No inference sent, no observed model, response, usage or latency. All providers disabled.
- Review and acceptance: Pending independent review and live evidence.
- Handoff: Confirm the account and ₹0 budget before an authorized single attempt. Retain only the redacted result. AC-009 remains blocked until acceptance, integration and verification.

[Ticket rules](TICKET-RULES.md)
