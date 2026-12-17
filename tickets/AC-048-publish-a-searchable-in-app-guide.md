# AC-048 — Publish a searchable in-app guide

- Status: OPEN
- Priority: P2
- Owner: Unassigned
- Blocked by: [AC-043](AC-043-use-a-guest-key-for-one-request.md) (guest key behavior), [AC-045](AC-045-replace-revoke-and-rotate-saved-credentials.md) (saved key lifecycle)
- Shared write scope: Public docs routes, navigation, search and reviewed content
- Source: [13.ROADMAP.MD](../docs/13.ROADMAP.MD) T10, [03.PRD.MD](../docs/03.PRD.MD) R11, R12, R13, R14, [05.UI-UX.MD](../docs/05.UI-UX.MD), [06.QA.MD](../docs/06.QA.MD), [08.DESIGN.MD](../docs/08.DESIGN.MD), [12.SECURITY.MD](../docs/12.SECURITY.MD), [14.DEPLOYMENT.MD](../docs/14.DEPLOYMENT.MD)

## Outcome

Build public /docs with keyboard search and deep links for getting started, workflow, providers and BYOK costs, privacy, exports and troubleshooting. Use the local identity component and state capability limitations. Exclude repository governance, internal prompts and any unpublished guides from the search index.

## Scope

**Boundary** — Public docs routes, navigation, search and reviewed content. Confirm paths and coordinate overlapping writes before editing.

**Out of scope** — An external CMS or promising unsupported features.

## Acceptance and evidence

- [ ] As a signed-out visitor search each guide, open a heading link and return to the studio. Verify exact names, official origin and current behavior for documented actions.
- [ ] Check empty search, stale links, mobile navigation, missing marks and privacy canaries. Never auto-publish repository files, keys or unpublished assets.
- [ ] Verify the owning contracts and run applicable lint, type, test, build and secret checks. For visible changes check keyboard, focus, phone layout and reduced motion.

Evidence plan: Public route and link crawl, keyboard trace and reviewed content list. Link redacted artifacts from the AC-048 PR below. Record commands or steps, inputs, tested SHA and expected versus actual behavior. Distinguish fixtures from live results. Any failed criterion or missing live prerequisite prevents acceptance.

## Execution record

- Owner and branch: JARVIS, local guest guide on `ac/AC-048-guest-field-guide` and Studio integration.
- Base and tested revisions: Guide baseline `6dbad77a29273cffe64caf3c292aa1a773cf7b75`; no tested revision of the integrated navigation.
- PR and artifacts: Direct integration requested. [Public guide](../src/app/docs/page.tsx) and [curated search data](../src/app/docs/guidebook.ts).
- Checks: NOT RUN — user deferred runtime tests. Source review only: six public chapters, client search, signed-out links and separate-tab help to protect unsaved edits.
- Limitations and outstanding blockers: AC-043 and AC-045 are not qualified. The provider and key section explains disabled functionality; it is not live provider documentation.
- Review and acceptance: Pending. No acceptance criteria marked complete.
- Handoff: Check keyboard order, mobile layout, section anchors, conflicting edits and private-data exclusion at the deferred gate.

[Ticket rules](TICKET-RULES.md)
