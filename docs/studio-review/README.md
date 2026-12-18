# Studio in the app

Run `npm run dev` from the repository root with the pinned Node and npm versions and installed lockfile dependencies. Open [Studio](http://localhost:3000/studio). The two HTML files in this folder preserve the original design review and its illustrative states. Next.js serves the working Studio from `src/app/studio`.

## Check a release in your browser

1. Open **New draft**. Name it *Blue Hour*, choose **Film**, then create the draft. The project name stays separate from its public title.
2. Use **Brief & artwork** for optional private notes and a local PNG or JPEG. To see artwork in Preview, keep the resized copy and explicitly turn on **Show saved artwork here only**. The default keeps only colors. The shelf uses decorative Aftercut stills by format, never private uploads.
3. In **Release copy**, write a title and description. Hashtags and YouTube tags are optional. Save, reopen the release from Projects and check your text. The wide layout previews as you write. On a phone, use **Preview**.
4. **Review & export** shows the public fields. Approve, then copy a selection or download TXT, Markdown or JSON. Edit the title to check that export locks again. Changing a saved brief requires bringing the earlier copy forward and approving again.

Browser drafts keep their current IndexedDB storage and owner checks. Account projects continue to store draft details only. No storage migration or new dependency is required.

## Account generation

[Generation](http://localhost:3000/studio/generate) respects the [owner preview gates](../BYOK-OWNER-PREVIEW.MD). An unconfigured install can still use the entire manual workflow. Generated kits remain in the current tab. No sample kit loads in place of a provider response.

**Provider settings** opens over the unsent brief. Esc or **Back to release** returns to that brief. An explicit access check uses eligible saved keys to refresh model metadata. Switching models, refreshing or changing a key clears send consent. The picker uses native radio controls. Down Arrow on its trigger opens the list, arrow keys move between selectable rows, Enter confirms and Escape closes.

This branch incorporates catalogue work from `review/byok-model-discovery` at `82ccab2`. OpenRouter zero-price listings and the [reviewed Groq and Google list](../evidence/PUBLISHED-FREE-MODELS.MD) are discovery evidence. Selection requires a current account grant, matching saved key and confirmed model or endpoint. A one-request key can be chosen only after a route qualifies. The provider catalogue cannot establish your billing plan or remaining quota. Confirm both before sending. Only a real successful response opens title comparison.

## Verification

`npm run check` includes the production build, the existing Studio checks and `e2e/studio-release.spec.ts`. The latter exercises both screen sizes, approval and export, private brief changes, the Settings return path and synthetic catalogue responses. It needs no provider credentials.
