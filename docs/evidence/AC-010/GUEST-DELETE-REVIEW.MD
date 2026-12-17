# Guest draft deletion review (AC-010)

Source preparation from `87fd6d45e28ebb7ea983f0d63b83ac7e28987f42`. This changes only the existing browser draft removal dialog. No runtime deletion was performed. It does not change account storage, authorize an account deletion or close AC-010 or AC-038.

The project input revision advances when notes or attachments change, but a new sample, an editorial save, approval or lock can advance a separate revision. The read-only dialog now checks the current local owner and input row, the exact saved kit and editorial revision (including a kit from earlier inputs), and the artwork sidecar bound to that owner/project. It discloses affected categories, not private text or image contents. A missing kit is a valid reviewed state; an unreadable kit is not silently treated as absent.

After confirmation, a single IndexedDB transaction re-reads those records and removes the exact project, saved kit and artwork only if the reviewed state still matches. Saved text and notes live in the project row. No write occurs on cancel, failed validation or stale review. The existing transaction only confirms after a successful commit. The dialog preserves Cancel and renewed review for recoverable failure; stale project changes tell the person to refresh. Downloaded files and separately copied account projects are outside this action.

- PASS: Scoped `tsc --noEmit`, ESLint with zero warnings on the modified TypeScript files, and diff whitespace inspection.
- NOT RUN: App, IndexedDB, browser, accessibility, race and build verification. Later exercise a draft with no kit, one with a saved approved kit and local attachments, an earlier kit, cancel, a second-tab kit save, a changed input, and unreadable storage. Confirm stale/canceled attempts preserve rows. On successful local deletion verify independent account copies and exported files are unaffected.
