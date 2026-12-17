# AFTERCUT

**The film is finished. The work isn't.**

An open-source AI release workspace for filmmakers, musicians, and creative studios. AFTERCUT aims to turn creative briefs, artwork, lyrics, and transcripts into editable, publish-ready release kits.

## What we're building

- **Creative intelligence:** Extract themes, tone, audience, and visual context from supplied creative materials.
- **Release kit:** Generate YouTube titles, descriptions, hashtags, video tags, and distinct title candidates for experiments.
- **Editorial workspace:** Review, edit, lock, and selectively regenerate content before approval.
- **Export:** Package approved release metadata in human-readable and machine-readable formats.

## Planned workflow

Creative brief + optional assets → Creative context → Release kit → Human review → Export

## Engineering principles

- Keep creators in control of AI-generated content.
- Separate supplied facts from model interpretations.
- Validate platform constraints with deterministic code.
- Minimize inference calls and support a zero-budget development workflow.
- Keep unpublished assets private by default.

## Status

The landing walkthrough and `/demo` show fictional examples. Guest Studio uses
an explicitly labeled local template; your draft stays in your browser, and no AI
provider is called. If account generation is enabled, it is separate and does not
substitute a guest template when a provider is unavailable. See the [local guest guide](docs/LOCAL-PREVIEW.MD).

For the separate **account generation** path, read the [provider setup guide](docs/BYOK-OWNER-PREVIEW.MD) first.
The local provider runner requires Linux or WSL, not native PowerShell. The regular
dev server lets you edit a brief at `/studio/generate` but cannot send it. Only after
setup, choose **Check account access** and select one approved provider/model pair.
Open **Studio → Settings** (`/settings`) for account key management. No provider key
belongs in `.env`. [Account key storage](docs/evidence/credential-vault/README.md)
is separate from model access and disabled until the operator provisions it.
The [catalog](docs/evidence/providers/MULTI-PROVIDER-QUICK.MD) lists available source
integrations, not promises of live access or free usage. A paid plan could charge you.

## Run locally

Use **Node 24.24.0** (also in `.nvmrc`) and **npm 11.21.3**. Check both with
`node -v` and `npm -v`. If your Node installation bundles a different npm,
select the pinned version in your Node version manager or run
`npm install --global npm@11.21.3 --ignore-scripts` in that Node environment.

From the root of a clean Git checkout:

```sh
node scripts/dependencies.mjs
npm ci
npm run dev
```

Open [localhost:3000](http://localhost:3000). Use **Start a release** on the
landing page or go directly to [Guest Studio](http://localhost:3000/studio/new).
The [guest walkthrough](docs/LOCAL-PREVIEW.MD#what-to-show) needs no account,
environment variables or provider key. Stop with Ctrl+C.

## Verify a change

```sh
npx playwright install chromium
npm run check
```

On a fresh Linux runner use `npx playwright install --with-deps chromium` to
include system libraries. Alternatively set `PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH`
to a compatible Chromium binary. The suite runs the dependency, secret and
browser-import guards, ESLint, strict typecheck, Vitest, production build and
Playwright. It starts and stops its own production server on 127.0.0.1:3100;
leave the port free. Screenshots land in `test-results/`. CI uploads only the
two public shell screenshots. For a manual production run, use `npm run build`
then `npm start`.

- **Dependencies:** commit exact direct versions and npm’s v3 lockfile together.
  Only HTTPS npm registry tarballs with SHA-512 integrity are accepted. Bundled
  children must be declared by a hashed parent. Project install scripts are
  disabled. Run `npm run check:deps` before installing a changed lockfile.
- **Boundaries:** use `src/app` for routes, `src/browser` for client components,
  `src/services` for application rules and `src/server` for privileged code.
  Mark server adapters with `import "server-only"`. `npm run check:imports`
  follows static imports, re-exports and literal dynamic imports within `src`
  from browser modules and `"use client"` entries. It rejects server and
  Node-only imports and opaque dynamic imports there. The generation routes
  and provider modules cannot import the guest Quick template, language sample
  or demo kits, even through shared modules. This check covers the known source
  paths in `scripts/boundaries.mjs`, not third-party package internals.
- **Secrets:** never add real credentials, even in tests. Use ignored
  `.env.local` only for local settings. `npm run check:secrets` checks tracked
  and non-ignored text files for common provider tokens, private keys and
  suspicious assignments. It reports paths and line numbers, not matching
  content. It is a heuristic, not a scan of Git history or binary assets.
- **Tests:** use `npm test` for Vitest fixtures and `npm run test:e2e` after
  a production build for the keyboard, layout and reduced-motion smoke checks.
  Guard tests mutate disposable fixtures only.

Inter Variable is bundled locally through Fontsource under the
[SIL Open Font License](public/inter-OFL.txt).

## License

[MIT](LICENSE) © 2026 Ayan Khan.
