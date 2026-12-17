# AC-051 — Deliver PDF and verify six Passport outputs

- Status: OPEN
- Priority: P2
- Owner: Unassigned
- Blocked by: [AC-049](AC-049-choose-a-safe-pdf-rendering-path.md) (validated renderer), [AC-050](AC-050-export-structured-json-and-csv.md) (structured formats)
- Shared write scope: PDF action, serializers and export regression
- Source: [13.ROADMAP.MD](../docs/13.ROADMAP.MD) T11, [03.PRD.MD](../docs/03.PRD.MD) R05, R08, R09, [05.UI-UX.MD](../docs/05.UI-UX.MD), [06.QA.MD](../docs/06.QA.MD), [10.CONTRACTS.MD](../docs/10.CONTRACTS.MD), [12.SECURITY.MD](../docs/12.SECURITY.MD)

## Outcome

Wire the selected renderer into the approved Passport and compare clipboard, TXT, Markdown, JSON, CSV and PDF against the same public projection. Update format help.

## Scope

**Boundary** — PDF action, serializers and export regression. Confirm paths and coordinate overlapping writes before editing.

**Out of scope** — Automatic distribution or nonapproved drafts.

## Acceptance and evidence

- [ ] Edit a rich multiline release, approve and download each format. Inspect PDF pages, keyboard interaction, plain-text YouTube output, Unicode, links and selected title.
- [ ] Across all outputs reject stale input, unauthorized revisions, hostile markup and private content. A renderer failure retains edits and permits recovery.
- [ ] Verify the owning contracts and run applicable lint, type, test, build and secret checks. For visible changes check keyboard, focus, phone layout and reduced motion.

Evidence plan: Format matrix, parsed files, PDF page renders and failure trace. Link redacted artifacts from the AC-051 PR below. Record commands or steps, inputs, tested SHA and expected versus actual behavior. Distinguish fixtures from live results. Any failed criterion or missing live prerequisite prevents acceptance.

## Execution record

- Owner and branch: Unassigned
- Base and tested revisions: Not started
- PR and artifacts: Not opened
- Checks: NOT RUN
- Limitations and outstanding blockers: Verify prerequisites and external access at pickup.
- Review and acceptance: Pending
- Handoff: Verify the merged behavior before releasing dependents.

### Approved clipboard parity slice

- Guest and account Passport copy use one formatter for the selected title, description, hashtags, YouTube tags, or whole public kit. Guest still re-reads local ownership and the exact saved revision before copying. Account uses the approved revision in the open tab.
- A revision edit makes clipboard actions unavailable until reapproved. An empty field does not replace the clipboard, and denied clipboard access offers read-only text for the selected field. A late response from an older account copy action doesn’t replace current feedback.
- NOT RUN — browser, end-to-end and download evidence deferred. AC‑049 and AC‑050 prerequisites remain open; no CSV, PDF, cloud history, platform publishing or six-output acceptance claimed.

### Requested-file receipts

- Guest and account TXT, Markdown and JSON show the actual requested filename, Blob byte length and approval scope; structured JSON also shows its document schema version. No project IDs, revision IDs, private context or extra fields are added to the public files.
- The receipt is presented after a browser download request, not as proof that a file was saved. Guest still verifies the current saved revision before building the file; the account preview still uses an explicitly approved revision in the current tab.
- NOT RUN — browser delivery, full format round trips, CSV and PDF remain unverified. This does not complete AC-051.

[Ticket rules](TICKET-RULES.md)
