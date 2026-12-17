# AC-044 — Store and test an account key securely

- Status: OPEN
- Priority: P2
- Owner: Unassigned
- Blocked by: [AC-042](AC-042-choose-a-model-and-enforce-inference-budgets.md) (verified providers and quotas)
- Shared write scope: Credential migration, RLS, /api/credentials and test endpoint
- Source: [13.ROADMAP.MD](../docs/13.ROADMAP.MD) T09, [03.PRD.MD](../docs/03.PRD.MD) R11, R12, [05.UI-UX.MD](../docs/05.UI-UX.MD), [10.CONTRACTS.MD](../docs/10.CONTRACTS.MD), [12.SECURITY.MD](../docs/12.SECURITY.MD), [14.DEPLOYMENT.MD](../docs/14.DEPLOYMENT.MD)

## Outcome

Create a TLS-only write path with authenticated encryption, deployment-managed key version and owner and provider binding. List only status and fingerprint. Test a saved key via an explicit limited provider call.

## Scope

**Boundary** — Credential migration, RLS, /api/credentials and test endpoint. Confirm paths and coordinate overlapping writes before editing.

**Out of scope** — Guest key persistence or plaintext recovery.

## Acceptance and evidence

- [ ] Using a disposable canary, verify ciphertext at rest, decryption only for calls, masked editing and status-only responses. Check another account cannot list or test it.
- [ ] Tamper with ciphertext, omit encryption config and replay a foreign key reference. All must fail closed. No secret in browser persistence, logs, history or errors.
- [ ] Verify the owning contracts and run applicable lint, type, test, build and secret checks. For visible changes check keyboard, focus, phone layout and reduced motion.

Evidence plan: Redacted storage inspection, negative API tests and test-action recording. Link redacted artifacts from the AC-044 PR below. Record commands or steps, inputs, tested SHA and expected versus actual behavior. Distinguish fixtures from live results. Any failed criterion or missing live prerequisite prevents acceptance.

## Execution record

- Owner and branch: Unassigned
- Base and tested revisions: Not started
- PR and artifacts: Not opened
- Checks: NOT RUN
- Limitations and outstanding blockers: Verify prerequisites and external access at pickup.
- Review and acceptance: Pending
- Handoff: Verify the merged behavior before releasing dependents.

[Ticket rules](TICKET-RULES.md)
