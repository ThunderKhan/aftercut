# AC-014 — Download approved TXT and Markdown

- Status: IN_PROGRESS
- Priority: P0
- Owner: JARVIS
- Blocked by: [AC-013](AC-013-edit-approve-and-copy-a-kit.md) (revision approval and public projection)
- Shared write scope: POST /api/export and basic serializers
- Source: [13.ROADMAP.MD](../docs/13.ROADMAP.MD) T03, [03.PRD.MD](../docs/03.PRD.MD) R08, R14, [05.UI-UX.MD](../docs/05.UI-UX.MD), [10.CONTRACTS.MD](../docs/10.CONTRACTS.MD), [12.SECURITY.MD](../docs/12.SECURITY.MD)

## Outcome

Offer guest downloads with stable names, line endings, language-safe text and separate metadata lists. Recheck approval against current input and sanitize links and filenames.

## Scope

**Boundary** — POST /api/export and basic serializers. Confirm paths and coordinate overlapping writes before editing.

**Out of scope** — PDF and structured exports.

## Acceptance and evidence

- [ ] Approve a multiline fictional kit with Unicode and inspect both actual downloads for selected text, credit order and playable reference links.
- [ ] A stale, unapproved or malformed request returns no file. Verify private sentinels and dangerous markup never appear in output.
- [ ] Verify the owning contracts and run applicable lint, type, test, build and secret checks. For visible changes check keyboard, focus, phone layout and reduced motion.

Evidence plan: Golden files, negative API tests and browser download evidence. Link redacted artifacts from the AC-014 PR below. Record commands or steps, inputs, tested SHA and expected versus actual behavior. Distinguish fixtures from live results. Any failed criterion or missing live prerequisite prevents acceptance.

## Local development slice

The editor offers TXT and Markdown only after saving approval. Each button re-reads the current guest project and its saved editor snapshot, then serializes only the same approved revision seen when clicked. The browser creates a local Blob, requests the download and releases the object URL. No upload, external link fetch or provider call is involved.

The current approved projection contains the selected title, description, hashtags and tags. Credits and reference links are not part of it and are not inferred or copied from private project inputs. `POST /api/export`, approved credits and links, and browser/negative acceptance evidence remain outstanding. Local Blob downloads do not prove deployment or server authorization.

## Execution record

- Owner and branch: JARVIS on `ac/AC-014-local-export`.
- Base and tested revisions: Exact AC-013 staging parent `7a8e850fcf9b33f9878393bae4e528ceeeab09dd`. No tested revision.
- PR and artifacts: No PR in the local-first batch. Source: `src/services/release-export.ts`, `src/browser/release-downloads.tsx` and the editor mount.
- Checks: NOT RUN — tests, build, browser downloads and provider/hosting checks deferred by owner.
- Limitations and outstanding blockers: AC-013 is staged, not accepted; no approved credit/link projection or server endpoint. Verify Unicode downloads, stale/invalid approvals, private-field exclusion, and mobile/keyboard behavior before claiming acceptance.
- Review and acceptance: Pending. Do not mark this slice DONE or claim an inspected download.
- Handoff: Verify the merged behavior before releasing dependents.

[Ticket rules](TICKET-RULES.md)
