# AC-047 — Persist workspace settings with visible consequences

- Status: OPEN
- Priority: P2
- Owner: Unassigned
- Blocked by: [AC-043](AC-043-use-a-guest-key-for-one-request.md) (guest credential policy), [AC-045](AC-045-replace-revoke-and-rotate-saved-credentials.md) (saved credential controls), [AC-031](AC-031-verify-the-entire-p1-workflow-in-both-themes.md) (theme and project defaults)
- Shared write scope: Settings, preferences and cross-session defaults
- Source: [13.ROADMAP.MD](../docs/13.ROADMAP.MD) T10, [03.PRD.MD](../docs/03.PRD.MD) R10, R11, R12, R14, [05.UI-UX.MD](../docs/05.UI-UX.MD), [08.DESIGN.MD](../docs/08.DESIGN.MD), [10.CONTRACTS.MD](../docs/10.CONTRACTS.MD), [12.SECURITY.MD](../docs/12.SECURITY.MD)

## Outcome

Unify theme, language, model identity, quota display, key actions, retention and guest import. Show current choices and apply account defaults only to intended new projects.

## Scope

**Boundary** — Settings, preferences and cross-session defaults. Confirm paths and coordinate overlapping writes before editing.

**Out of scope** — External account linking beyond approved auth.

## Acceptance and evidence

- [ ] Change settings, open a new project on another session and verify the correct defaults, SVG labels and limits. Confirm older overrides are preserved.
- [ ] Reject foreign writes and unavailable models. Never reveal a saved key. Simulate a failed save and show the actual persisted choice.
- [ ] Verify the owning contracts and run applicable lint, type, test, build and secret checks. For visible changes check keyboard, focus, phone layout and reduced motion.

Evidence plan: Preference boundary tests and responsive two-session walkthrough. Link redacted artifacts from the AC-047 PR below. Record commands or steps, inputs, tested SHA and expected versus actual behavior. Distinguish fixtures from live results. Any failed criterion or missing live prerequisite prevents acceptance.

## Execution record

- Owner and branch: Unassigned
- Base and tested revisions: Not started
- PR and artifacts: Not opened
- Checks: NOT RUN
- Limitations and outstanding blockers: Verify prerequisites and external access at pickup.
- Review and acceptance: Pending
- Handoff: Verify the merged behavior before releasing dependents.

### Account provider settings surface

- Branch: `ac/AC-047-provider-settings`. Reachable from Studio without leaving an unsaved draft; listed models are not confirmation of runtime eligibility.
- Scope: named-provider catalog and key management backed by account-scoped metadata, an enabled vault, a session-bound confirmation stamp and optimistic concurrency. No key is recovered or stored in browser persistence. Custom connectors and persistent account model defaults remain unavailable until their own authorization and data paths exist.
- Design review: repository Impeccable (Operate, Harden and Craft floor), Unslop and Better Accessibility guided precise labels, responsive native controls and stable status announcements.
- NOT RUN — runtime, browser accessibility and credential flow verification deferred by the owner. Before acceptance, verify account switching, stale replace/remove, blank or malformed key-state responses, successful add/replace/remove, keyboard/focus and phone layout. Defense-in-depth and vault activation are recorded separately.

[Ticket rules](TICKET-RULES.md)
