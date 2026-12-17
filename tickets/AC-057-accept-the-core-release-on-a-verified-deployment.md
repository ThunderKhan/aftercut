# AC-057 — Accept the core release on a verified deployment

- Status: OPEN
- Priority: P2
- Owner: Unassigned
- Blocked by: [AC-017](AC-017-verify-the-live-p0-submission.md) (verified submission artifacts), [AC-054](AC-054-measure-live-model-behavior-under-a-hard-budget.md) (live quality evidence), [AC-055](AC-055-audit-responsive-access-and-ai-branding.md) (access and brand acceptance), [AC-056](AC-056-verify-security-and-recovery-across-the-core.md) (security and recovery proof)
- Shared write scope: Core release checklist, README, guides, rollback and operations
- Source: [13.ROADMAP.MD](../docs/13.ROADMAP.MD) T12, [03.PRD.MD](../docs/03.PRD.MD) R01, R02, R03, R04, R05, R06, R07, R08, R09, R10, R11, R12, R13, R14, [02.MVP.MD](../docs/02.MVP.MD), [06.QA.MD](../docs/06.QA.MD), [07.DECISIONS.MD](../docs/07.DECISIONS.MD), [12.SECURITY.MD](../docs/12.SECURITY.MD), [14.DEPLOYMENT.MD](../docs/14.DEPLOYMENT.MD)

## Outcome

Revalidate P0 submission evidence and every P1 and P2 exit on the integrated revision. Check deployment authorization, provider and host terms, migrations, environment separation, callbacks and service scopes.

## Scope

**Boundary** — Core release checklist, README, guides, rollback and operations. Confirm paths and coordinate overlapping writes before editing.

**Out of scope** — Auto-merge, external submission or enabling extensions.

## Acceptance and evidence

- [ ] Run locked CI and smoke guest generation, signed-in editing, import, history, export and docs on the authorized live URL. Verify recording, sanitized request IDs, latency, error and quota monitoring plus rollback and recovery.
- [ ] Leave both extensions closed on any missing live proof, failed check, unapproved deployment or unresolved privacy issue. Verify provider outage and exhausted quota behavior without spending.
- [ ] Run the applicable integrated regression and privacy checks on the tested revision. Missing live evidence keeps the gate open.

Evidence plan: Accepted revision, deployment URL, one to two minute recording, runbook, actual check summaries and release signals. Link redacted artifacts from the AC-057 PR below. Record commands or steps, inputs, tested SHA and expected versus actual behavior. Distinguish fixtures from live results. Any failed criterion or missing live prerequisite prevents acceptance.

## Execution record

- Owner and branch: Unassigned
- Base and tested revisions: Not started
- PR and artifacts: Not opened
- Checks: NOT RUN
- Limitations and outstanding blockers: Verify prerequisites and external access at pickup.
- Review and acceptance: Pending
- Handoff: Verify the merged behavior before releasing dependents.

[Ticket rules](TICKET-RULES.md)
