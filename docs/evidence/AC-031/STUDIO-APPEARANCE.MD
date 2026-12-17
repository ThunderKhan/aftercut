# AC-031: workspace appearance source

Base: `13f78243e2bbb40f9aa8c4541cbf60131922f706`. This is the theme implementation slice, not whole-ticket acceptance.

**Entry:** Studio → Settings → Appearance. The native group offers System, Light and Dark. Studio and Settings share the preference in the same browser; other pages, including the Tempo landing, demo and sign-in, keep their existing colors and motion.

- Only the validated theme string is written to browser storage. No account preference, cookies, tracking, server mutation or draft content is read or written by the picker. If storage rejects the save, the current tab still updates and reports the limitation. Other open tabs can react to storage changes.
- System is stable for SSR and hydration and uses native OS color-scheme CSS before JavaScript. An explicit saved preference is applied to the scoped workspace during client commit. On a slow initial load the System palette can paint first; there is no cookie, root mutation or blocking inline script to guarantee otherwise.
- Workspace tokens handle warm dark panels, text, inputs, focus and status, with dark text preserved on orange actions. Current provider marks use the appropriate existing local light/dark variant after hydration. Existing motion and final-media preview presentation were not redesigned.
- The new setting uses native radios, visible targets and focus, checked state independent of color, a mobile wrap, and no bespoke animation. Browser, keyboard, forced-colors, contrast and reduced-motion behavior were not exercised.

**Deferred proof:** Keep AC-031 open until the blocked AC-028/029/030 workflow can be reviewed together. On phone and desktop, use Tab/arrow keys and confirm explicit choice reloads; change OS preference while System is selected; compare another Studio tab and the stable public landing; cover local storage denial; recheck long labels, form errors, focused controls, dialogs, marks, and P1 Lens/Passport in both themes. Verify that changing appearance does not reset the draft, approval or focus.

No tests, browser runs, hosting, auth or live calls were performed for this source slice.

References: [React external-store hydration](https://react.dev/reference/react/useSyncExternalStore#adding-support-for-server-rendering), [W3C color-scheme preference](https://www.w3.org/TR/mediaqueries-5/#prefers-color-scheme), [WHATWG Web Storage events](https://html.spec.whatwg.org/multipage/webstorage.html#the-storage-event).

## Guest project list focus follow-up

Source base: `87fd6d45e28ebb7ea983f0d63b83ac7e28987f42`. Activating **Refresh list** or **Try again**
previously removed the focused button while loading. The handler now moves
focus to the existing **Your projects** heading before removing the action.
The live region stays outside any busy state and reports loading and successful
refresh without moving focus again. The existing error alert, dialog focus,
project ordering and storage operations are unchanged.

Deferred browser check: Tab to Refresh list, activate by keyboard, and verify
visible focus at Your projects. Tab away while storage is pending; the result
must not pull focus back. Repeat for Try again, a refreshed empty list, and a
storage failure with a screen reader. This source change was not run and does
not close AC-031 or certify WCAG.
