# AC-013 — Edit, approve and copy a kit

- Status: IN_PROGRESS
- Priority: P0
- Owner: JARVIS
- Blocked by: [AC-012](AC-012-recover-a-failed-generation-without-duplicating-work.md) (recoverable guest results)
- Shared write scope: Release editor, approval state and clipboard
- Source: [13.ROADMAP.MD](../docs/13.ROADMAP.MD) T03, [03.PRD.MD](../docs/03.PRD.MD) R03, R05, R08, [05.UI-UX.MD](../docs/05.UI-UX.MD), [10.CONTRACTS.MD](../docs/10.CONTRACTS.MD), [12.SECURITY.MD](../docs/12.SECURITY.MD)

## Outcome

Select a strategy, edit the title, description, hashtags and tags, then approve the current revision. Copy a field or the public kit as plain text and preserve edits on reload.

## Scope

**Boundary** — Release editor, approval state and clipboard. Confirm paths and coordinate overlapping writes before editing.

**Out of scope** — Rich text, field locks or downloads.

## Acceptance and evidence

- [ ] Use keyboard controls to select and edit a title. Approve and compare clipboard data with the chosen content after reopening the draft.
- [ ] Changing an approved field invalidates approval. Denied clipboard permission offers manual copy. Never include private prompts, credentials or unrelated candidates in selected text.
- [ ] Verify the owning contracts and run applicable lint, type, test, build and secret checks. For visible changes check keyboard, focus, phone layout and reduced motion.

Evidence plan: Browser trace and exact clipboard assertions. Link redacted artifacts from the AC-013 PR below. Record commands or steps, inputs, tested SHA and expected versus actual behavior. Distinguish fixtures from live results. Any failed criterion or missing live prerequisite prevents acceptance.

## Execution record

- Owner and branch: JARVIS, `ac/AC-013-editorial`.
- Base and tested revisions: staged on AC-012 `299a480be01779777deed73207da4440bf31ac9a`; no tested revision.
- PR and artifacts: Not opened. Editor is wired to the persisted local Quick Kit sample only.
- Checks: NOT RUN — user deferred lint, strict typecheck, tests, build, scan and browser evidence to final integration.
- Limitations and outstanding blockers: No live inference, hosting, verified clipboard capture or download evidence. Save edits explicitly or approve before closing the project. Local cross-tab recovery reconciles non-overlapping fields within the same kit, shows the persisted value for overlapping edits, and never writes or approves a rebased draft until a new explicit action. Browser verification is still deferred. Browser storage does not establish authenticated server approval.
- Review and acceptance: Pending verification and human review. Do not mark DONE.
- Handoff: AC-014 can consume the maintained public-only projection on an isolated stack. Verify keyboard editing, approval invalidation, reload and the denied clipboard flow before accepting AC-013.

### Account preview approval guidance

- Scope: The real account-generated review uses the existing public-field projection, directs keyboard focus to the first failed field and names the export consequence before approval. Clipboard outcome and manual fallback belong to the action and revision that requested them. The shared Passport remains the sole approval-state announcement.
- Design reference: [affectUI Decision Inbox](https://www.affectui.com/components/decision-inbox), concept only. No upstream code, dependency or asset was copied. The approval decision has no animation, timer, step percentage or claimed publishing check.
- NOT RUN — live provider, runtime, browser and automated tests deferred by owner. Before acceptance, check missing or oversized fields, reapproval after edits, keyboard focus, denied clipboard and a delayed clipboard response after edit. Account review remains tab-local; this slice does not establish P0 live acceptance.

[Ticket rules](TICKET-RULES.md)
