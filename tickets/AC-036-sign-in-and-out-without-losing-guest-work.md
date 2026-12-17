# AC-036 — Sign in and out without losing guest work

- Status: OPEN
- Priority: P2
- Owner: Unassigned
- Blocked by: [AC-035](AC-035-qualify-free-authentication-and-private-storage.md) (approved callback and email environment), [AC-010](AC-010-create-and-reopen-a-guest-project.md) (guest draft isolation)
- Shared write scope: Login, OAuth and passwordless callbacks, session boundary
- Source: [13.ROADMAP.MD](../docs/13.ROADMAP.MD) T08, [03.PRD.MD](../docs/03.PRD.MD) R10, R11, R14, [05.UI-UX.MD](../docs/05.UI-UX.MD), [10.CONTRACTS.MD](../docs/10.CONTRACTS.MD), [12.SECURITY.MD](../docs/12.SECURITY.MD), [14.DEPLOYMENT.MD](../docs/14.DEPLOYMENT.MD)

## Outcome

Offer guest continuation, Google and passwordless email. Validate callback origin, redirect allowlist, state, session expiry and sign-out. Keep local work separate until explicit import.

## Scope

**Boundary** — Login, OAuth and passwordless callbacks, session boundary. Confirm paths and coordinate overlapping writes before editing.

**Out of scope** — Cloud project import and profile editing.

## Acceptance and evidence

- [ ] Exercise both methods with authorized test identities, renew a session and sign out. A guest can still enter without an account. Check secure cookie settings.
- [ ] Reject tampered callbacks, open redirects and expired or replayed links. Cancellation and delivery failures keep the draft without automatic upload.
- [ ] Verify the owning contracts and run applicable lint, type, test, build and secret checks. For visible changes check keyboard, focus, phone layout and reduced motion.

Evidence plan: Redacted callback matrix, session tests and guest isolation recording. Link redacted artifacts from the AC-036 PR below. Record commands or steps, inputs, tested SHA and expected versus actual behavior. Distinguish fixtures from live results. Any failed criterion or missing live prerequisite prevents acceptance.

## Execution record

- Owner and branch: Unassigned
- Base and tested revisions: Not started
- PR and artifacts: Not opened
- Checks: NOT RUN
- Limitations and outstanding blockers: Verify prerequisites and external access at pickup.
- Review and acceptance: Pending
- Handoff: Verify the merged behavior before releasing dependents.

[Ticket rules](TICKET-RULES.md)
