# Local Release Passport and stale revision checks

Scope: a saved browser draft, not account or provider generation. This supports AC-030 and the TXT/Markdown portion of AC-014; it does not close either ticket.

[Two Playwright tests](../../e2e/studio-passport-integrity.spec.ts) passed against the local production server in Chromium. They use a synthetic browser-owned project, attach a real test TXT through the project UI, and do not use a provider or account credential.

- The visible Passport, native clipboard, TXT, Markdown, and JSON v1 agree on the approved title, description, hashtags, and YouTube tags. Exact strings include each format's expected escaping and separators, a Hindi title, and a comma-bearing tag. A private brief, the TXT contents and filename, and saved source IDs are absent from all five outputs. No app API request was observed.
- Three pages sharing the browser's IndexedDB open the same project. When the first page approves a newer revision, an older page cannot download the stale approval, and another cannot overwrite the newer copy with an old save. Its unsaved text remains available. Checking the latest copy doesn't restore export; the page must explicitly approve it again.

This does not establish a public credits, links, or language projection, live inference, clipboard interoperability beyond this Chromium run, or the broader release acceptance criteria.
