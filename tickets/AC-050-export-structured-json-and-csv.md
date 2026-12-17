# AC-050 — Export structured JSON and CSV

- Status: OPEN
- Priority: P2
- Owner: Unassigned
- Blocked by: [AC-031](AC-031-verify-the-entire-p1-workflow-in-both-themes.md) (Passport), [AC-034](AC-034-compare-releases-and-fork-the-chosen-version.md) (versioned selection)
- Shared write scope: Export projection and structured serializers
- Source: [13.ROADMAP.MD](../docs/13.ROADMAP.MD) T11, [03.PRD.MD](../docs/03.PRD.MD) R08, R09, [05.UI-UX.MD](../docs/05.UI-UX.MD), [10.CONTRACTS.MD](../docs/10.CONTRACTS.MD), [12.SECURITY.MD](../docs/12.SECURITY.MD)

## Outcome

Offer versioned public JSON and a CSV of strategy candidates from one approved revision. Preserve multilingual content, quoting and line breaks while protecting spreadsheet consumers.

## Scope

**Boundary** — Export projection and structured serializers. Confirm paths and coordinate overlapping writes before editing.

**Out of scope** — Raw private project dumps or import.

## Acceptance and evidence

- [ ] Parse both downloads back with independent readers. Compare selected fields, five candidate strategies and public values against the approved revision.
- [ ] Reject stale approval. Exercise formula prefixes, embedded delimiters, hidden context and credential markers without spreadsheet execution or disclosure.
- [ ] Verify the owning contracts and run applicable lint, type, test, build and secret checks. For visible changes check keyboard, focus, phone layout and reduced motion.

Evidence plan: Round-trip fixtures and browser download tests. Link redacted artifacts from the AC-050 PR below. Record commands or steps, inputs, tested SHA and expected versus actual behavior. Distinguish fixtures from live results. Any failed criterion or missing live prerequisite prevents acceptance.

## Local JSON slice

After approving the current guest kit in Studio, choose **Download JSON** in the Release Passport. The browser reads the saved owner, project, input revision, kit and editor approval again before requesting a local file. The landing walkthrough still offers TXT and Markdown only.

The UTF-8 JSON object has `schemaVersion: 1`, the selected `title` and `description` as strings, and `hashtags` and `tags` as separate ordered string arrays. This is public release text, not a project backup. There are no internal IDs, account fields, unselected titles, private inputs, file references or generation metadata. Text deliberately entered in public fields is included.

Do not derive the five-candidate CSV from this approval: only the selected title is in the current Passport. Candidate-level review, version selection, spreadsheet safeguards and round-trip evidence remain outstanding.

## Execution record

- Owner and branch: JARVIS on `ac/approved-export-formats` (local JSON preparation only).
- Base and tested revisions: AC-013 recovery `066b270a9fa69631f7879e1a0b2b0fd35f2652a2` over main `8dd955c`. No tested revision.
- PR and artifacts: No PR. Source: `src/services/release-export.ts`, `src/browser/release-downloads.tsx` and `src/browser/editorial-kit.tsx`.
- Checks: PASS — scoped strict TypeScript on the editor and landing walkthrough import graphs, ESLint on the three changed source files, and `git diff --check`. NOT RUN — tests, build and browser download inspection deferred by owner.
- Limitations and outstanding blockers: AC-031 and AC-034 remain open. No CSV or historical snapshot selection. No export API or server verification.
- Review and acceptance: Pending
- Handoff: Compare a parsed JSON file to the displayed four fields, including Unicode, multiline text, embedded quotes and comma-containing tags. Confirm that changes in another tab, unapproved edits and replaced kits prevent export. Verify no other draft fields are included.

### Multilingual filenames for shipped formats

- TXT, Markdown and JSON derive a suggested basename from the approved selected title; Hindi letters and combining marks no longer collapse to the same generic name. ASCII titles keep the existing word separators and 64-byte stem cap.
- The fixed `aftercut-` prefix avoids [Windows reserved device basenames](https://learn.microsoft.com/en-us/windows/win32/fileio/naming-a-file). Only letter/number words and their marks reach the stem; control, bidi formatting and path punctuation do not. The extension remains format-owned. Long stems stop at a whole grapheme where supported, or at a complete word. Payloads, JSON schema and approval checks are unchanged.
- NOT RUN — browser and filesystem acceptance deferred. Verify a Hindi conjunct, mixed-script title, ASCII title, reserved device basename, punctuation-only title and long Unicode title after approval. Verify unapproved/stale revisions still produce no download. Browsers may adjust the suggested name.

[Ticket rules](TICKET-RULES.md)
