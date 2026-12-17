# Guest sample lock preservation (AC-024 / AC-025)

Source preparation from main `13f78243e2bbb40f9aa8c4541cbf60131922f706`. Applies only to the explicitly requested, labeled, offline guest sample. It does not add account locks, section inference or a production fixture fallback, and does not close either ticket.

| Action | Required local state | Result |
|---|---|---|
| Toggle a field lock | Same browser owner, project, input, stored kit and editorial revision. Save pending edits first. | Save the setting and fresh unapproved editorial revision atomically. Locking protects saved copy at replacement, not against the person's edits. |
| Change project inputs | Current saved project revision. | Existing approval, copy and export are unavailable for the prior kit. The prior saved text and precise lock choices remain visible for review. |
| Confirm the earlier kit and explicitly build a replacement sample | Same owner and current input; the earlier saved input, kit and editorial revision still match exactly what was reviewed. | Keep only the earlier locked fields in the new editable draft. The titles lock carries the selected strategy and all five saved title options. New template fields and generation evidence remain in the template record; no earlier approval carries forward. |
| Cancel or encounter a stale/unreadable save | No authorized current write. | Keep the prior stored data; do not fall back to unlocked or approved output. |

Manual follow-through, not performed: open a guest sample, edit and save each field, approve, then lock Description and Titles. Reload and confirm checks remain and approval needs a new decision. Change the topic or attached context; review the earlier saved copy, then explicitly build the replacement. Confirm the locked old text (including title choice) remains byte-for-byte; only unlocked fields use the new template. Verify the earlier approval cannot export. In two local tabs also check denial of a lock/saved edit based on a stale editorial revision, and denied replacement if another tab already changed the reviewed kit or project. Check keyboard focus, narrow widths and both themes.

- PASS: Scoped `tsc --noEmit`, ESLint with zero warnings on affected TypeScript files, and diff whitespace inspection.
- NOT RUN: IndexedDB runtime, two-tab verification, browser, visual/keyboard checks, test/build suite, or live/deployed behavior.
- Remaining gates: AC-022 validated Deep, AC-023 protected context, AC-013 acceptance, authenticated persistent kit IO and verified selective generation. Keep the [production output rule](../../../ENGINEERING.MD#studio-output-production-vs-guest-examples).
