# AC-002 — Verify zero-cost hosting and runtime limits

- Status: IN_REVIEW
- Priority: P0
- Owner: Codex
- Blocked by: None
- Shared write scope: Hosting decision and operational limits
- Source: [13.ROADMAP.MD](../docs/13.ROADMAP.MD) T01, [03.PRD.MD](../docs/03.PRD.MD) R12, R14, [07.DECISIONS.MD](../docs/07.DECISIONS.MD), [14.DEPLOYMENT.MD](../docs/14.DEPLOYMENT.MD)

## Outcome

Check Vercel candidate eligibility for this use against current terms. Record runtime, request, duration, transfer and quota ceilings with source dates and an enforceable no-spend policy.

## Scope

**Boundary** — Hosting decision and operational limits. Confirm paths and coordinate overlapping writes before editing.

**Out of scope** — Production deployment or enabling billing.

## Acceptance and evidence

- [x] Compare a representative guest generation request and streaming or nonstreaming timeout to documented limits. Test on an authorized isolated free target if available.
- [x] An unknown allowance, ineligible account or required billing leaves the candidate disabled. Report the exact unresolved condition.
- [x] Record dated sources, versions and measured observations separately from estimates. Leave unverified capabilities disabled.

Evidence plan: Dated eligibility matrix and measured or unverified bounds. Link redacted artifacts from the AC-002 PR below. Record commands or steps, inputs, tested SHA and expected versus actual behavior. Distinguish fixtures from live results. Any failed criterion or missing live prerequisite prevents acceptance.

## Execution record

- Owner and branch: Codex · `ac/AC-002-hosting`
- Base and tested revisions: `38f7b75859a12b7f0845b30b831dc629af6146b3` → evidence at `e159ef6fd16b5417b0177c84c83ccafeae6a3ccb`
- PR and artifacts: [PR #2](https://github.com/ThunderKhan/aftercut/pull/2) · [Dated eligibility matrix and executable comparison](../docs/evidence/AC-002.md)
- PASS — On 2026-12-17, `curl -fsSL` retrieved eight Vercel sources with matching update dates. Checked terms, quotas and Git ownership. Relative links resolved, estimates matched the fixture assumptions and `git diff --check origin/main...HEAD` passed.
- PASS — Ran the linked Node v24.22.3 example. The fictional body measured 180 UTF-8 bytes. The 30 s scenario fit. Oversized input, oversized output and 301 s were rejected in the offline calculation.
- BLOCKED — No authorized isolated free target. Operator eligibility, account data settings, remaining free quotas and live runtime remain unverified. Keep hosting disabled with zero admitted calls.
- NOT RUN — App checks (no app or CI at base), live inference and deployment.
- Review and acceptance: Human review pending. No deployment approval.
- Handoff: AC-009 stays gated pending integration and verified prerequisites, including live evidence.

[Ticket rules](TICKET-RULES.md)
