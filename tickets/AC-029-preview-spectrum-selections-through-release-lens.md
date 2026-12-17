# AC-029 — Preview Spectrum selections through Release Lens

- Status: OPEN
- Priority: P1
- Owner: JARVIS (local preview slice)
- Blocked by: [AC-027](AC-027-explain-release-readiness-at-approval.md) (valid selected metadata)
- Shared write scope: Strategy comparison and approximate YouTube preview
- Source: [13.ROADMAP.MD](../docs/13.ROADMAP.MD) T06, [03.PRD.MD](../docs/03.PRD.MD) R03, R05, R07, [05.UI-UX.MD](../docs/05.UI-UX.MD), [08.DESIGN.MD](../docs/08.DESIGN.MD), [10.CONTRACTS.MD](../docs/10.CONTRACTS.MD)

## Outcome

Present all five Spectrum strategies and rationales. Switch the selected candidate, desktop or mobile preview and artwork while editing. Label the preview approximate.

## Scope

**Boundary** — Strategy comparison and approximate YouTube preview. Confirm paths and coordinate overlapping writes before editing.

**Out of scope** — Real uploads and A/B testing.

## Acceptance and evidence

- [ ] Select each title in turn and compare current description, credits and truncation with the editor at two widths. Show a sensible no-artwork state.
- [ ] Do not invent engagement, render unsafe markup or treat visual truncation as a platform violation. Locked selections stay intact.
- [ ] Verify the owning contracts and run applicable lint, type, test, build and secret checks. For visible changes check keyboard, focus, phone layout and reduced motion.

Evidence plan: Keyboard walkthrough and paired desktop and phone renders. Link redacted artifacts from the AC-029 PR below. Record commands or steps, inputs, tested SHA and expected versus actual behavior. Distinguish fixtures from live results. Any failed criterion or missing live prerequisite prevents acceptance.

## Execution record

- Owner and branch: JARVIS, `ac/AC-029-local-release-lens` (local preview only).
- Base and tested revisions: AC-013 recovery `066b270a9fa69631f7879e1a0b2b0fd35f2652a2`; no runtime-tested revision.
- PR and artifacts: No per-ticket PR requested. The editor mounts one local Lens before readiness; Passport remains approval-only.
- Checks: NOT RUN per owner. Source review only, no UI or platform proof.
- Limitations and outstanding blockers: AC-027 and upstream readiness/lock acceptance remain open. Preview shows only the current selected title and description, including any explicitly typed credits. It never derives credits or links from private inputs. A kept, resized PNG requires a separate local display choice; visual clipping is not a platform rule.
- Review and acceptance: Pending. This local slice does not accept AC-029 or unblock dependent tickets.
- Handoff: At the deferred check, compare all five strategies and multiline edits on phone and desktop. Verify keyboard widths, full text, empty fields, stale edits, focus loss, palette-only vs retained artwork, mistaken owner/revision, invalid bytes and no transfer. Ensure no cover enters Passport or approved exports.

[Ticket rules](TICKET-RULES.md)
