# AC-030 / AC-029 local source slice

This branch prepares a narrow, browser-local workbench slice. Neither ticket is accepted.

- Release Passport is fed only by the immutable four-field approved projection already used by AC-014: selected title, description, hashtags and YouTube tags. A draft, unsaved post-approval edit or observed stale revision has no approved snapshot. Actions still reread and guard the exact saved revision before using the existing clipboard, TXT and Markdown paths.
- The optional Release Lens presents the same approved title and description at constrained Desktop and Phone widths. It is approximate, does not load artwork, makes no claim about platform limits or reach, and does not expose private inputs, project IDs, source data, or advisory review.
- Scope leaves AC-025 context/reconciliation, AC-026 advisory analysis, AC-027 readiness, AC-028 language preferences, richer AC-029 editing/artwork modes, and AC-030 separate credits/links/language for their real contracts. Existing AC-029 title/rationale chooser remains unchanged. Private data pasted intentionally into public fields is not auto-filtered; the Passport shows that copy for manual review.
- Next gate: compare copy/TXT/Markdown to displayed data after reassignment and fresh approval, exercise an independent-revision conflict, and check keyboard/device layouts once authorized. No browser/manual, build, test suite, provider, hosted data or deploy checks ran in this source slice.
