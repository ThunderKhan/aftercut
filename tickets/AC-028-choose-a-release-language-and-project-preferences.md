# AC-028 — Choose a release language and project preferences

- Status: OPEN
- Priority: P1
- Owner: Unassigned
- Blocked by: [AC-027](AC-027-explain-release-readiness-at-approval.md) (reviewed generation and checks)
- Shared write scope: Language controls, project defaults and prompt locale
- Source: [13.ROADMAP.MD](../docs/13.ROADMAP.MD) T06, [03.PRD.MD](../docs/03.PRD.MD) R03, R11, R14, [05.UI-UX.MD](../docs/05.UI-UX.MD), [08.DESIGN.MD](../docs/08.DESIGN.MD), [10.CONTRACTS.MD](../docs/10.CONTRACTS.MD), [11.AI-PIPELINE.MD](../docs/11.AI-PIPELINE.MD)

## Outcome

Default output to English, persist language and project editorial preferences and apply them to Quick, Deep and section regeneration. Preserve original source text.

## Scope

**Boundary** — Language controls, project defaults and prompt locale. Confirm paths and coordinate overlapping writes before editing.

**Out of scope** — Translation of application chrome or automatic style mining.

## Acceptance and evidence

- [ ] Switch language, confirm drift and deliberately regenerate. Inspect a multilingual sample, persisted preference and output after reload.
- [ ] Reject unsupported selections and prevent unsupported factual translation of names or URLs. Verify unrelated projects retain their settings.
- [ ] Verify the owning contracts and run applicable lint, type, test, build and secret checks. For visible changes check keyboard, focus, phone layout and reduced motion.

Evidence plan: Prompt diffs, multilingual live sample with editorial review and browser assertions. Link redacted artifacts from the AC-028 PR below. Record commands or steps, inputs, tested SHA and expected versus actual behavior. Distinguish fixtures from live results. Any failed criterion or missing live prerequisite prevents acceptance.

## Execution record

- Owner and branch: Local guest language slice, `ac/AC-028-local-language`.
- Base and tested revisions: Source base `6dbad77a29273cffe64caf3c292aa1a773cf7b75`. No runtime-tested revision.
- PR and artifacts: No PR per owner. Local templates: `src/services/generation/sample-language.ts`, `src/services/generation/quick.ts`.
- Checks: NOT RUN — owner deferred tests, including browser and multilingual live checks.
- Limitations and outstanding blockers: AC-027 and reviewed live generation remain open. This slice is for English or Hindi local templates selected at creation, not live inference, translation of user text, style mining, switching an existing draft, Deep mode or regeneration.
- Review and acceptance: Pending.
- Handoff: Ensure `createGuestProject` stores the validated draft language without overriding it. Later verify two same-title drafts in different languages, reload, unchanged names, unsupported choice rejection and private-source exclusion. Keep the live acceptance gate open.

[Ticket rules](TICKET-RULES.md)
