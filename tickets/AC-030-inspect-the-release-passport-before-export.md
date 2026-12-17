# AC-030 — Inspect the Release Passport before export

- Status: OPEN
- Priority: P1
- Owner: Unassigned
- Blocked by: [AC-027](AC-027-explain-release-readiness-at-approval.md) (current readiness and approval), [AC-014](AC-014-download-approved-txt-and-markdown.md) (basic file serializers)
- Shared write scope: Public projection, Passport review and download actions
- Source: [13.ROADMAP.MD](../docs/13.ROADMAP.MD) T06, [03.PRD.MD](../docs/03.PRD.MD) R08, R14, [05.UI-UX.MD](../docs/05.UI-UX.MD), [10.CONTRACTS.MD](../docs/10.CONTRACTS.MD), [12.SECURITY.MD](../docs/12.SECURITY.MD)

## Outcome

Show the exact approved public fields, selected title, credits, links, tags and language before copying or downloading. Explain exclusions and mark stale approvals.

## Scope

**Boundary** — Public projection, Passport review and download actions. Confirm paths and coordinate overlapping writes before editing.

**Out of scope** — PDF, CSV, JSON and publishing.

## Acceptance and evidence

- [ ] Compare the on-screen Passport to actual TXT, Markdown and clipboard contents after a change and fresh approval.
- [ ] Inject private notes, protected facts, secrets and internal source IDs. Assert none are exported and a revision race stops the download.
- [ ] Verify the owning contracts and run applicable lint, type, test, build and secret checks. For visible changes check keyboard, focus, phone layout and reduced motion.

Evidence plan: Projection fixtures and extracted file comparisons. Link redacted artifacts from the AC-030 PR below. Record commands or steps, inputs, tested SHA and expected versus actual behavior. Distinguish fixtures from live results. Any failed criterion or missing live prerequisite prevents acceptance.

## Execution record

- Owner and branch: Unassigned
- Base and tested revisions: Not started
- PR and artifacts: Not opened
- Checks: NOT RUN
- Limitations and outstanding blockers: Verify prerequisites and external access at pickup.
- Review and acceptance: Pending
- Handoff: Verify the merged behavior before releasing dependents.

[Ticket rules](TICKET-RULES.md)
