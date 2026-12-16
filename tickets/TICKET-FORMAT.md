# Ticket format

Copy the following structure into one file per approved ticket: `AC-NNN-short-slug.md`. Replace every placeholder. This template is not a work item.

# AC-NNN — Observable outcome

- Status: OPEN
- Priority: P0 / P1 / P2 / P3 (per roadmap)
- Owner: Unassigned
- Blocked by: None (or direct ticket IDs with reasons)
- Shared write scope: None (or named seams)
- Source: owning specification and requirement references

## Outcome
User-visible behavior or falsifiable engineering result; why it matters.

## Scope
In scope, explicit non-goals, affected feature/contract boundaries. Confirm paths against current code before editing.

## Acceptance and evidence
- [ ] Observable success behavior and exact verification method.
- [ ] Relevant failure/negative behavior and regression check.
- [ ] Contract compatibility and applicable quality gates.

Evidence plan: command or user flow, fixture, expected result, artifact location and failure condition. Identify live versus mocked checks.

## Execution record
Populate during implementation: owner, branch, base revision, tested revision, PR, actual checks and artifacts, limitations, review/acceptance, remaining blockers. Use PASS / FAIL / BLOCKED / NOT RUN. Never prefill successful results.

See [rules](TICKET-RULES.md).
