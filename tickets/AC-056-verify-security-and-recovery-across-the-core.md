# AC-056 — Verify security and recovery across the core

- Status: OPEN
- Priority: P2
- Owner: Unassigned
- Blocked by: [AC-052](AC-052-verify-cloud-history-and-guest-migration-together.md) (integrated cloud lifecycle)
- Shared write scope: Security suite, secret scan and privacy regression
- Source: [13.ROADMAP.MD](../docs/13.ROADMAP.MD) T12, [03.PRD.MD](../docs/03.PRD.MD) R05, R08, R09, R10, R11, R12, R14, [06.QA.MD](../docs/06.QA.MD), [10.CONTRACTS.MD](../docs/10.CONTRACTS.MD), [11.AI-PIPELINE.MD](../docs/11.AI-PIPELINE.MD), [12.SECURITY.MD](../docs/12.SECURITY.MD), [14.DEPLOYMENT.MD](../docs/14.DEPLOYMENT.MD)

## Outcome

Exercise API and storage ownership with anonymous, A and B callers. Cover origin and session expiry, credential rotation, hostile uploads and prompts, private exports, quotas, outage and deletion.

## Scope

**Boundary** — Security suite, secret scan and privacy regression. Confirm paths and coordinate overlapping writes before editing.

**Out of scope** — Testing against unrelated or production accounts.

## Acceptance and evidence

- [ ] Cold-start an isolated test environment with migrations. Exercise concurrent Quick, Deep and section regeneration limits for managed and BYOK access. Trace a guest failure through reproduction, request ID, fix or documented blocker, regression guard and proposed post-release check.
- [ ] Reject foreign reads and writes, raw upstream responses, metadata leaks, replay and cloud deletion gaps. Scan logs, client bundles, histories and evidence for synthetic sentinels.
- [ ] Check the isolated deployed security boundary with synthetic data. Review both server and browser logs for secrets.

Evidence plan: Negative-case matrix, redaction proof, cleanup counts and recovery transcript. Link redacted artifacts from the AC-056 PR below. Record commands or steps, inputs, tested SHA and expected versus actual behavior. Distinguish fixtures from live results. Any failed criterion or missing live prerequisite prevents acceptance.

## Execution record

- Owner and branch: Unassigned
- Base and tested revisions: Not started
- PR and artifacts: Not opened
- Checks: NOT RUN
- Limitations and outstanding blockers: Verify prerequisites and external access at pickup.
- Review and acceptance: Pending
- Handoff: Verify the merged behavior before releasing dependents.

[Ticket rules](TICKET-RULES.md)
