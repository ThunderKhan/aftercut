# Local preview and take-home walkthrough

Use the `ac/studio-context-preview` checkout. It combines the Studio first-use flow and local editorial review with optional private release inputs. Record the exact revision if you capture a walkthrough.

This preview uses fictional content, a deterministic sample generator and browser-local storage. It does not contact an AI provider, publish a release or deploy a site. No account, API key, environment file or paid service is required.

## Start from a clean checkout

1. Select **Node 24.24.0** (also in [.nvmrc](../.nvmrc)) and **npm 11.21.3**.
2. Confirm the versions. If npm differs, use your version manager or install the pinned npm with `npm install --global npm@11.21.3 --ignore-scripts` in that Node environment.
3. From the repository root on the local integration branch, run:

```sh
node -v
npm -v
git rev-parse --short HEAD
node scripts/dependencies.mjs
npm ci
npm run dev -- --port 3002
```

Open [localhost:3002](http://localhost:3002), or the port printed by Next.js. Install may need access to the npm registry; the sample workflow itself needs no provider access. Keep this preview on port 3002. Its v3 IndexedDB changes must stay separate from the v2 preview’s browser data on its existing port (for example, 3000 or 3001). Use the same browser profile and exact URL when reopening a draft. Do not clear or migrate the old preview’s data just to run this branch. Stop the server with Ctrl+C.

## What to show

1. Open **View offline sample** (direct path: [/demo](http://localhost:3002/demo)). Show the **Offline sample** label, then switch from **Night Ferry** (film) to **Low Signal** (music). These are read-only fictional examples.
2. Open **Studio** (direct path: [/studio/new](http://localhost:3002/studio/new)). Enter `Night Ferry, a short film about a courier on a late crossing`, optionally select Film, and create a local draft. Build the local sample and inspect the candidate titles, description, hashtags and distinct YouTube tags.
3. Select a title and edit the description, using fictional multiline text. Approve the current revision, then use **Copy public kit**, **Download TXT** and **Download Markdown**. If automatic clipboard access is unavailable, use the manual-copy text. Check for the actual files in your browser downloads; a button click is not proof the files were saved.
4. Open **Private release inputs** to add fictional context, attach a UTF-8 TXT/SRT file or extract colors from a licensed PNG/JPEG. These inputs stay in the browser and are not used by the template sample. A saved input change makes an earlier kit and its approval stale; copy or download any approved kit you want to keep before editing inputs. The original artwork is never retained. If you opt in, only a resized PNG is kept. No text analysis is performed.
5. Reopen the same draft from [/studio](http://localhost:3002/studio). Edit and save a previously approved field: copy and download should stay unavailable until the new revision is approved. Keep unpublished or private materials out of any walkthrough.

For a short recording, spend about 15 seconds on the offline example and its label, 45 seconds on the local draft and edit, and 30 seconds on approval, the actual downloads and reopened state. Show the tested revision and label the recording **local sample workflow**, not live AI or a deployed product. Use a repository link plus recording only if the submission form permits that route.

## Deferred verification

When verification is authorized, leave port 3100 free and run:

```sh
npx playwright install chromium
npm run check
```

For a fresh Linux runner missing browser libraries, use `npx playwright install --with-deps chromium`. The gate runs the dependency, secret, browser-import and ticket checks, ESLint, typecheck, Vitest, a production build and Playwright. Confirm the integrated user flow separately: keyboard and phone layout, reduced motion, reload, cancellation, stale revisions, approved clipboard text, and both UTF-8 downloads. Check v2 → v3 migration in an isolated browser profile, source references across edits, text removal, artwork retention/deletion, and that private inputs are not included in public exports. Test edit-after-approval and a second tab without exposing private inputs in the evidence. Record the exact revision and actual outcomes, not just intended behavior.

Only the selected title, description, hashtags and YouTube tags are included in current local exports. They use browser downloads; the server export endpoint and approved credit/link projection are not part of this preview. [AC-017](../tickets/AC-017-verify-the-live-p0-submission.md) remains open: it requires authorized verified free hosting, real inference, a verified public deployment, quality checks and a live deployed recording. A local sample or local recording does not satisfy that gate.
