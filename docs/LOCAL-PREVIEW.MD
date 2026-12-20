# Local preview and take-home walkthrough

Use a clean checkout of `main` or the specific preview commit you want to review. Record the exact revision if you capture a walkthrough.

Try the single fictional Guest Studio preview on the landing page. In Guest Studio, write and save your own release copy in this browser; no account, provider call or deployment is needed. Previously saved guest samples are still readable in the same browser. Neither path replaces account generation.

## Start from a clean checkout

1. Select **Node 24.24.0** (also in [.nvmrc](../.nvmrc)) and **npm 11.21.3**.
2. Confirm the versions. If npm differs, use your version manager or install the pinned npm with `npm install --global npm@11.21.3 --ignore-scripts` in that Node environment.
3. From the repository root, run:

```sh
node -v
npm -v
git rev-parse --short HEAD
node scripts/dependencies.mjs
npm ci
npm run dev -- --port 3002
```

Open [localhost:3002](http://localhost:3002), or the port printed by Next.js. Install may need access to the npm registry; the guest workflow needs no provider access. Use the same browser profile and exact URL when reopening a draft. If you are comparing with an older preview that uses a different browser storage version, run it on a separate port. Stop the server with Ctrl+C.

## What to show

1. Open the [Guest Studio preview](http://localhost:3002/#guest-preview) on the landing page. Review the labeled fictional copy. It does not create a project or save changes.
2. Choose **Open Studio** (direct path: [/studio](http://localhost:3002/studio)). You can attach images, notes, or SRT subtitles in Brief; linked files do not enter model requests, and only an explicit retention choice keeps text or subtitles when saving. Open **Titles & copy** in the stepper to write a title, description, hashtags and separate YouTube tags without a model. Open **Review & export**, optionally give the draft a separate name, and select **Save draft on this device**. No template fills the draft and the unsent Brief text is not used as its name.
3. Approve the current revision, then copy or request **TXT**, **Markdown** and **JSON** downloads. If the clipboard is unavailable, copy the provided text manually. Check the actual files in your downloads; a button click is not proof that the browser saved them.
4. Open **Private release inputs** to add fictional context, attach UTF-8 TXT/SRT or extract colors from licensed PNG/JPEG. These inputs stay in this browser. Copy or download approved work you want to keep before changing context. The original artwork is never retained; if you opt in, only a resized PNG is kept. No AI analysis is performed.
5. Reopen the same draft from [/studio/projects](http://localhost:3002/studio/projects). In **Brief & artwork → Project details**, change the **Output language** or **Release format** and select **Save preferences**. This only changes the local draft settings; it neither translates the current words nor uses a model. Bring the earlier copy forward deliberately and approve it again before export. Keep unpublished material out of the recording.

Show the exact revision during a recording. Label it **local writing and review**, not live AI or a deployed product. Use a repository link plus recording only if the submission form permits it.

## Deferred verification

When verification is authorized, leave port 3100 free and run:

```sh
npx playwright install chromium
npm run check
```

For a fresh Linux runner missing browser libraries, use `npx playwright install --with-deps chromium`. The gate runs the dependency, secret, browser-import and ticket checks, ESLint, typecheck, Vitest, a production build and Playwright. Confirm the integrated user flow separately: keyboard and phone layout, reduced motion, reload, cancellation, stale revisions, approved clipboard text, and TXT, Markdown and JSON downloads. Check v2 → v3 migration in an isolated browser profile, source references across edits, text removal, artwork retention/deletion, and that private inputs are not included in public exports. Test edit-after-approval and a second tab without exposing private inputs in the evidence. Record the exact revision and actual outcomes, not just intended behavior.

Only the selected title, description, hashtags and YouTube tags are included in current local exports. They use browser downloads; the server export endpoint and approved credit/link projection are not part of this preview. [AC-017](../tickets/AC-017-verify-the-live-p0-submission.md) remains open: it requires authorized verified free hosting, real inference, a verified public deployment, quality checks and a live deployed recording. A local sample or local recording does not satisfy that gate.
