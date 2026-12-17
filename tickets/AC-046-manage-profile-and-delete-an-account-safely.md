# AC-046 — Manage profile and delete an account safely

- Status: OPEN
- Priority: P2
- Owner: Unassigned
- Blocked by: [AC-043](AC-043-use-a-guest-key-for-one-request.md) (guest BYOK separation), [AC-045](AC-045-replace-revoke-and-rotate-saved-credentials.md) (account credential lifecycle)
- Shared write scope: Profile, session revocation and deletion workflow
- Source: [13.ROADMAP.MD](../docs/13.ROADMAP.MD) T10, [03.PRD.MD](../docs/03.PRD.MD) R10, R11, R12, [05.UI-UX.MD](../docs/05.UI-UX.MD), [10.CONTRACTS.MD](../docs/10.CONTRACTS.MD), [12.SECURITY.MD](../docs/12.SECURITY.MD), [14.DEPLOYMENT.MD](../docs/14.DEPLOYMENT.MD)

## Outcome

Expose identity, account status and sign-out at /profile. Confirm destructive account removal with reauthorization as appropriate, remove owned projects, assets and keys, and explain remaining retention limits.

## Scope

**Boundary** — Profile, session revocation and deletion workflow. Confirm paths and coordinate overlapping writes before editing.

**Out of scope** — Deleting real users or changing provider retention policies.

## Acceptance and evidence

- [ ] Use disposable A and B accounts. Cancel, then confirm deletion of A. Check applications, rows, storage, sessions and credentials, including an interrupted cleanup retry.
- [ ] A stale session cannot act after revocation. B’s data and independent guest originals remain intact. Do not claim immediate deletion of backups or provider-held copies.
- [ ] Verify the owning contracts and run applicable lint, type, test, build and secret checks. For visible changes check keyboard, focus, phone layout and reduced motion.

Evidence plan: Redacted object counts, session tests and recovery trace. Link redacted artifacts from the AC-046 PR below. Record commands or steps, inputs, tested SHA and expected versus actual behavior. Distinguish fixtures from live results. Any failed criterion or missing live prerequisite prevents acceptance.

## Execution record

- Owner and branch: Unassigned
- Base and tested revisions: Not started
- PR and artifacts: Not opened
- Checks: NOT RUN
- Limitations and outstanding blockers: Verify prerequisites and external access at pickup.
- Review and acceptance: Pending
- Handoff: Verify the merged behavior before releasing dependents.

[Ticket rules](TICKET-RULES.md)
