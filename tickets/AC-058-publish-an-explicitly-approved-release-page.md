# AC-058 — Publish an explicitly approved release page

- Status: OPEN
- Priority: P3
- Owner: Unassigned
- Blocked by: [AC-057](AC-057-accept-the-core-release-on-a-verified-deployment.md) (verified core release)
- Shared write scope: Pages projection, slug routing, ownership and consent
- Source: [13.ROADMAP.MD](../docs/13.ROADMAP.MD) T13, [03.PRD.MD](../docs/03.PRD.MD) R08, R15, [05.UI-UX.MD](../docs/05.UI-UX.MD), [06.QA.MD](../docs/06.QA.MD), [10.CONTRACTS.MD](../docs/10.CONTRACTS.MD), [12.SECURITY.MD](../docs/12.SECURITY.MD)

## Outcome

Preview a public-only projection from an approved revision. Show exactly which copy, credits, references and licensed artwork are public. Require explicit confirmation and an isolated test target. Keep public enablement off until the revocation ticket is accepted.

## Scope

**Boundary** — Pages projection, slug routing, ownership and consent. Confirm paths and coordinate overlapping writes before editing.

**Out of scope** — Indexing private work or enabling Relay.

## Acceptance and evidence

- [ ] Publish a fictional approved kit in an isolated environment and visit /release/[slug] anonymously at phone and desktop widths. Verify responsive layout, safe links, navigation and public object scope.
- [ ] No public page for drafts, canceled consent, stale approval or foreign projects. Test slug collision, unsafe content and private asset canaries without leaking signed URLs.
- [ ] Verify the anonymous route on an isolated target. Confirm denial before consent without posting to the public internet.

Evidence plan: Preview and anonymous render, publication audit and denied-request tests. Link redacted artifacts from the AC-058 PR below. Record commands or steps, inputs, tested SHA and expected versus actual behavior. Distinguish fixtures from live results. Any failed criterion or missing live prerequisite prevents acceptance.

## Execution record

- Owner and branch: Unassigned
- Base and tested revisions: Not started
- PR and artifacts: Not opened
- Checks: NOT RUN
- Limitations and outstanding blockers: Verify prerequisites and external access at pickup.
- Review and acceptance: Pending
- Handoff: Verify the merged behavior before releasing dependents.

Read-only planning: [Pages and Relay prerequisites](../docs/evidence/extensions/PAGES-RELAY-PREPARATION.MD). Core release remains a blocking prerequisite; no behavior or acceptance has changed.

[Ticket rules](TICKET-RULES.md)
