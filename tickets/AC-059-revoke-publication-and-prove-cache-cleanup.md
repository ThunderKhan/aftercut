# AC-059 — Revoke publication and prove cache cleanup

- Status: OPEN
- Priority: P3
- Owner: Unassigned
- Blocked by: [AC-058](AC-058-publish-an-explicitly-approved-release-page.md) (published projection)
- Shared write scope: Pages revocation, cache, lifecycle and audit
- Source: [13.ROADMAP.MD](../docs/13.ROADMAP.MD) T13, [03.PRD.MD](../docs/03.PRD.MD) R11, R15, [05.UI-UX.MD](../docs/05.UI-UX.MD), [06.QA.MD](../docs/06.QA.MD), [10.CONTRACTS.MD](../docs/10.CONTRACTS.MD), [12.SECURITY.MD](../docs/12.SECURITY.MD), [14.DEPLOYMENT.MD](../docs/14.DEPLOYMENT.MD)

## Outcome

Offer explicit unpublish and revoke access on project or account removal. Isolate published content from later draft edits and require fresh approval for republishing.

## Scope

**Boundary** — Pages revocation, cache, lifecycle and audit. Confirm paths and coordinate overlapping writes before editing.

**Out of scope** — Promises to remove third-party copies.

## Acceptance and evidence

- [ ] Open the page and artwork as a visitor, edit privately, revoke, then check previously fetched links and caches. Verify the owner sees the actual state and audit event.
- [ ] Repeated revocation is safe, a foreign request fails and interrupted cleanup cannot silently leave content public. Verify release remains unavailable until renewed consent.
- [ ] Check visitor access after cache expiry and on a fresh client using the isolated test deployment.

Evidence plan: Two-browser publish and unpublish trace, cache checks and cleanup log. Link redacted artifacts from the AC-059 PR below. Record commands or steps, inputs, tested SHA and expected versus actual behavior. Distinguish fixtures from live results. Any failed criterion or missing live prerequisite prevents acceptance.

## Execution record

- Owner and branch: Unassigned
- Base and tested revisions: Not started
- PR and artifacts: Not opened
- Checks: NOT RUN
- Limitations and outstanding blockers: Verify prerequisites and external access at pickup.
- Review and acceptance: Pending
- Handoff: Verify the merged behavior before releasing dependents.

[Ticket rules](TICKET-RULES.md)
