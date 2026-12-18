# Aftercut landing UI skill audit

**Scope:** the public `/` only: navigation, hero/carousel, guest walkthrough, release-kit example, FAQ, footer wordmark/shader, mobile, motion, and landing account-entry regression. The Studio application, account routes/behavior, and deployment are outside this audit.

One demonstrated app issue justified a patch: a focused **Pause walkthrough** button disappeared at natural completion and focus dropped to the document body. Code revision [`7c40dc9`](https://github.com/ThunderKhan/aftercut/commit/7c40dc93fa682c27c2c471a38b8bad708c46f4b9) keeps the disappearing control mounted just long enough to hand keyboard focus to the existing **Reset** button. The walkthrough still finishes normally and no focus is moved if Pause was not focused. No copy, visual layout, media, route or timing change. [`1cbf664`](https://github.com/ThunderKhan/aftercut/commit/1cbf664bd0a2b30673626c45b8233e3054196b11) and [`aefcc3d`](https://github.com/ThunderKhan/aftercut/commit/aefcc3dee19e95da009850e3cb21a041a6e7439c) refine only the regression's viewport/hydration setup; neither changes app code. This audit ledger is a separate docs-only commit on the existing review branch.

## Decide what to do next

1. Recheck the current review revision and run only a test for a reproduced landing defect. Preserve approved visuals and behavior.
2. On a fresh inventory change, count exact tracked skill paths and add one disposition per new key; do not execute unrelated tools or rerun equivalent audits.
3. Keep candidate improvements distinct from failures. Optional evidence gaps: clear and recover an empty walkthrough title/description in a focused browser test; measure actual phone target behavior before resizing the user-approved inline YouTube mark; measure production-like mobile media loading before altering assets. Merchant/analytics/deploy work is not part of this landing pass.
4. Do not mark AC-016 accepted from this pass. There is no full exact-head CI, device/assistive-technology, production SEO, field-vitals, analytics, or live auth evidence.

## Coverage method

Inventory source: `git ls-tree -r --name-only a6994d11abd5b3aea4990c836a234b87aadf647c -- .agents` filtered to tracked `.agents/skills/**/SKILL.md` paths. The independently verified auth ledger is not evidence about this landing page. Five workers each processed five entries per batch: eight complete rounds and a final 19-entry round. **219 unique keys across 22 groups** have one disposition each. An applicable source/evidence review is not a full run of unrelated toolchain or formal workflow instructions.

- **Reviewed:** applied the skill's pertinent criteria to the current landing, using exact source or correctly dated test evidence.
- **Equivalent:** another scoped check already covers the concrete objective; this is not a separate full skill run.
- **Excluded:** scope, platform, vendor or approval does not fit this landing audit.
- **Deferred / unverified:** not proved with the available devices, measurement, or delivery scope. Not a passing test.

## Evidence

| Revision | Evidence | Boundary |
| --- | --- | --- |
| `a6994d1` landing code | Real Chromium 158 at 1440×900 reproduced the focus loss: Pause was focused without activation; autoplay reached Review, removed Pause, and left `document.activeElement` at BODY. | Browser ran the verified code-identical `ec4de0d` landing fixture; the intervening commit was the account ledger only. |
| `7c40dc9` | Real Chromium completed Review and focused Reset, with Pause removed and focus not on BODY. Targeted ESLint and TypeScript passed. | The first committed test stopped in Edit before its focus assertion; the independent centered-view probe passed. Test setup corrected in `1cbf664`. |
| `1cbf664` | Committed case timed out awaiting hydration before focus assertions. | This is not a passing suite or a focus-handoff failure. |
| `aefcc3d` | Bounded rerun stopped during local Next compilation, before any browser assertion. | Exact test blob and app identity were verified. Do not mark the committed case or full suite green; the direct Chromium focus observation above is the passing behavior evidence. |
| `a6994d1` exact source | Isolated carousel arc/wrap checks passed 16,400 sampled assertions; the local walkthrough model traversed 110 reachable states, preserved every sampled manual edit, and uninterrupted play reached Review. | Pure source/data checks, not a browser or real AI-generation run. |
| `1ed5a9a` | Historical 4/4 landing shell Chromium tests. Footer: both tested glyphs made all nine black, only one lifted, gutter restored fade; software WebGL visible, reduced motion and touch exercised. | Historical result, not a new full suite run. Compared through `a6994d1`: intervening changes were auth-only and its ledger. |
| `c56a82d` | Historical 28/28 targeted Chromium and actual landing-header/footer dissolve frames. | Not a new auth, production, or field-performance result. |

## Follow-up: browser rerun, visual proof, and public markup

The follow-up pinned `13551fe`, which differs from `aefcc3d` only by this ledger. No application change is implied by the runner diagnostics below.

- **Walkthrough runner:** Default production Turbopack rejected the isolated fixture's dependency symlink outside its project root. The alternative production Webpack attempt was stopped during compilation, before HTTP or Chromium. The warmed Next 16.5.2 Webpack development server served `/` and the unchanged Playwright test ran in Chromium 158. It focused Pause, then timed out waiting for Review at 25 seconds while the Brief was still being typed. A separate live trace kept intersection at 100%, the document visible, playback active and Pause focused through both the test's scroll and an explicit centered scroll. It had typed 20 characters at 26.8 seconds, 35 at 48.0 seconds and 67 at 84.0 seconds. The trace reached Review after 100.481 seconds, removed Pause, and left Reset focused; console errors were absent. This identifies a measured timer/render cadence constraint, not a visibility-gate or focus-handoff failure. A disposable virtual-clock experiment did not complete hydration and was not kept. The final, byte-verified Playwright test passed **1/1 in 33.7 seconds** in real Chromium 158 against the warmed local Next Webpack server. It explicitly centers the preview and uses finite 45-second hydration and 135-second Review budgets (200-second case cap); it keeps natural application timing and all three end-state assertions. No fixed sleep, clock replacement, production build, or broader suite pass is claimed.
- **Fresh screenshots:** Inspected fresh Chromium 158 renders at 1440×900 (hero, walkthrough Brief and Titles, footer) and 390×844 (hero). Document widths equaled viewport widths. The hero text, inline YouTube mark, controls, local artwork, and intentional edge poster crop fit at the inspected sizes. Mobile walkthrough/menu capture did not finish, and a Next development overlay appeared in some desktop captures when the capture tool hid the form caret during hydration. This is local presentation evidence, not a whole-page pixel comparison or a native-device/production test.
- **Structured data:** Local `/` returned HTTP 200 with one `Aftercut` title, one `From brief to release.` H1, and the expected release-kit description. Raw server HTML and hydrated Chromium DOM had no JSON-LD, Microdata, RDFa type markers, or canonical link. [Google's site-name guidance](https://developers.google.com/search/docs/appearance/site-names) requires the canonical public homepage URL for its `WebSite` feature. No verified public origin was configured and deploying is outside this branch review. The public FAQ is still ordinary HTML and [Google no longer shows FAQ rich results](https://developers.google.com/search/updates). No placeholder URL, rich-results guarantee, or external validator was used.
- **Actual screen reader:** Deferred. The available cloud image had no Orca or speech runtime and the connected Windows desktop was offline. DOM/Chromium keyboard focus cannot establish speech. On Windows, [open Narrator](https://support.microsoft.com/en-us/accessibility/windows/narrator/chapter-1-introducing-narrator) with **Win+Ctrl+Enter** and open the local landing page in Edge. With motion allowed and the walkthrough in view, tab to **Pause walkthrough** without activating it; when Review appears, listen for **Reset** and check that the next Tab continues normally. Also verify Skip to content and that enabling reduced motion suppresses automatic playback.

## Findings by surface

- **Nav and hero:** true Studio/account/docs links, repeatable anchors, native viewport movement; approved short hero copy and exact local inline YouTube branding preserved. Existing named controls, skip link, keyboard escape handling, reduced-motion and mobile menu source checked.
- **Carousel and motion:** visible-slot easing, one active clip, poster fallback, scroll/resize cleanup, stable keyboard region and swipe/tap alternatives; native landing-to-auth motion remains scoped and respects manual pause, browser motion preference, or edited preview text. No frame-time trace or touch-phone measurement was added.
- **Walkthrough:** prepared examples stay local, manual edits take over, focused completion repaired as above. The source already disables review and shows recovery guidance for empty title/description; current test coverage of that recovery remains a useful follow-up.
- **Export, FAQ, footer:** fictional example and public-only export match the actual export contract; documentation fragment IDs exist; native exclusive FAQ keeps keyboard disclosure. Footer uses approved decorative shader, wordmark whole-color/single-letter lift and stable pointer hitboxes.
- **Design and performance:** source contrasts include white/action 5.85:1, hover 5.41:1, body/canvas 12.18:1 and muted/canvas 5.44:1. Inter, design tokens, responsive composition and visual identity retained; no source-based metric is presented as a WCAG/SEO/conversion or live performance certification.

## Inventory totals

| Group | Entries | Reviewed | Equivalent | Excluded | Deferred |
| --- | ---: | ---: | ---: | ---: | ---: |
| 01-design | 19 | 7 | 0 | 12 | 0 |
| 02-anti-slop | 8 | 6 | 0 | 2 | 0 |
| 03-typography-color | 4 | 4 | 0 | 0 | 0 |
| 04-motion | 15 | 13 | 0 | 2 | 0 |
| 05-ui-ux | 15 | 9 | 0 | 6 | 0 |
| 06-frontend | 10 | 7 | 0 | 3 | 0 |
| 07-backend | 16 | 1 | 0 | 15 | 0 |
| 08-architecture | 6 | 1 | 0 | 5 | 0 |
| 09-engineering | 15 | 1 | 1 | 13 | 0 |
| 10-testing | 12 | 6 | 3 | 3 | 0 |
| 11-debugging | 7 | 2 | 1 | 4 | 0 |
| 12-code-review | 11 | 3 | 1 | 7 | 0 |
| 13-security | 13 | 4 | 0 | 9 | 0 |
| 14-database | 5 | 0 | 0 | 5 | 0 |
| 15-performance | 6 | 4 | 0 | 2 | 0 |
| 16-accessibility | 5 | 4 | 0 | 0 | 1 |
| 17-seo | 6 | 4 | 0 | 2 | 0 |
| 18-devops | 12 | 0 | 0 | 12 | 0 |
| 19-observability | 6 | 0 | 0 | 6 | 0 |
| 20-documentation | 6 | 1 | 0 | 5 | 0 |
| 21-product | 11 | 7 | 0 | 4 | 0 |
| 22-agent-workflows | 11 | 1 | 2 | 8 | 0 |
| **Total** | **219** | **85** | **8** | **125** | **1** |

## Complete per-skill disposition

Each key expands to `.agents/skills/<group>/<key>/SKILL.md`. Each occurs once below. The group basis and named clarifications explain exclusions and equivalent routes without repeating identical text for each irrelevant package.

### 01-design

Basis: New brand, theme, artwork, design export, or build workflows do not replace the approved Aftercut landing surface; applicable identity/tokens/layout reviews use the checked-in design authority.

- Reviewed: `brand`, `design-system`, `extract-design-md`, `frontend-design`, `landing-page-design`, `ui-styling`, `ui-ux-pro-max`.
- Excluded: `banner-design`, `canvas-design`, `design`, `enhance-prompt`, `figma-designer`, `generate-design`, `hue`, `theme-factory`.
- Excluded: `brand-guidelines`. Prescribes Anthropic's palette and fonts, not Aftercut's approved identity.
- Excluded: `code-to-design`. Stitch export would create a new artifact outside the requested source audit.
- Excluded: `design-md`. Stitch synthesis/export is not a new requested artifact; existing DESIGN.MD authority was reviewed.
- Excluded: `manage-design-system`. Stitch-oriented system management is not used for this checked-in landing surface.

### 02-anti-slop

Basis: A new visual direction is not authorized; applicable existing-surface craft reviews preserve the approved editorial layout and assets.

- Reviewed: `anti-ui-slop`, `charles-polish`, `charles-unslop`, `impeccable`, `taste-skill`, `unslop`.
- Excluded: `charles-unreasonable-craft`. A build/redesign pass would replace approved visuals; retain the existing frame.
- Excluded: `hallmark`. Build/redesign or stamp workflow is not authorized; current approved visual floor preserved.

### 03-typography-color

Basis: Source contrast math, Inter, responsive measure, and existing hierarchy checked; no visual resizing needed without actual evidence.

- Reviewed: `better-colors`, `better-layout`, `better-typography`, `charles-color-analysis`.

### 04-motion

Basis: Existing user-approved carousel, walkthrough, FAQ, page transition and footer motion reviewed against preference, lifecycle and interaction rules. Do not substitute glossary/new choreography work for tested behavior.

- Reviewed: `animation-performance`, `better-motion`, `charles-ux-animation`, `choreograph`, `emil-design-eng`, `find-animation-opportunities`, `gestures`, `improve-animations`, `react-view-transitions`, `remove-animations`, `review-animations`, `scroll-craft`.
- Reviewed: `motion-web`. Reviewed the existing static product-first design, viewport-driven video/shader, and preference gates.
- Excluded: `animation-vocabulary`.
- Excluded: `animate`. The landing's established animations get source review, not a new animation build.

### 05-ui-ux

Basis: Existing navigation, hero, preview, export, FAQ, and footer reviewed for state/hierarchy; new mockups, product-interface design builds, external examples or variants are not this audit.

- Reviewed: `better-interface`, `better-ui`, `charles-design-laws`, `charles-design-tips`, `design-system-patterns`, `interface-review`, `state-machine`, `ui-design`, `web-design-guidelines`.
- Excluded: `build-design`, `charles-hero-mockups`, `explain-interface`, `variant`.
- Excluded: `interface-design`. The repo skill explicitly excludes marketing/landing pages.
- Excluded: `ui-radar`. External screenshot/reference discovery is out of scope for an existing approved design.

### 06-frontend

Basis: Existing Next/React shared route seams, local state, fixed paths and scope of CSS checked; no dependency/library/modernization rollout.

- Reviewed: `composition-patterns`, `modern-javascript-patterns`, `narrow-react-prop-types`, `nextjs-app-router-patterns`, `react-best-practices`, `react-state-management`, `typescript-advanced-types`.
- Excluded: `react-modernization`, `shadcn`, `tailwind-design-system`.

### 07-backend

Basis: Landing is a local marketing route, not a backend/Python/API redesign. Only existing media/navigation fallback handling may be meaningfully reviewed here.

- Reviewed: `error-handling-patterns`.
- Excluded: `api-design-principles`, `async-python-patterns`, `nodejs-backend-patterns`, `python-anti-patterns`, `python-background-jobs`, `python-code-style`, `python-configuration`, `python-design-patterns`, `python-error-handling`, `python-packaging`, `python-project-structure`, `python-resilience`, `python-resource-management`, `python-type-safety`, `uv-package-manager`.

### 08-architecture

Basis: Source boundaries may be inspected; no monorepo, dependency upgrade, domain model or application architecture change is warranted.

- Reviewed: `codebase-design`.
- Excluded: `architecture-patterns`, `dependency-upgrade`, `domain-modeling`, `improve-codebase-architecture`, `monorepo-management`.

### 09-engineering

Basis: The review objective was already specified; no further plans, specs, tickets, external interviews, or developer workflow installation.

- Reviewed: `verification-before-completion`.
- Equivalent: `ask-matt`. The explicit user scope and ordered review lanes already supply the needed direction.
- Excluded: `brainstorming`, `executing-plans`, `grill-me`, `grill-with-docs`, `grilling`, `implement-spec`, `implement`, `rpi`, `setup-matt-pocock-skills`, `to-spec`, `to-tickets`, `wayfinder`, `writing-plans`.

### 10-testing

Basis: Existing landing TS tests and pure browser-facing helpers are in scope. Fuzzing campaigns, Python, and fresh heavyweight tooling are not.

- Reviewed: `e2e-testing-patterns`, `javascript-testing-patterns`, `playwright`, `property-based-testing`.
- Reviewed: `webapp-testing`. Reviewed source and existing runtime evidence without a broad rerun.
- Equivalent: `playwright-interactive`. Existing browser evidence inspected; not a separate exact-head interactive campaign.
- Equivalent: `tdd`. Equivalent actual browser red-before-write and focused green-after-write documented; not a claim that the exact committed test ran red or that the full formal workflow was used.
- Equivalent: `test-driven-development`. Overlaps the evaluated red/green regression choice.
- Excluded: `mutation-testing`, `python-testing-patterns`.
- Excluded: `coverage-analysis`. Its workflow is fuzzing coverage, not duplicate browser path coverage.
- Reviewed: `screenshot`. Fresh desktop hero, walkthrough Brief and Titles, and footer plus mobile hero inspected. Mobile walkthrough/menu capture not available; this is not a full visual regression comparison.

### 11-debugging

Basis: Use a bounded reproduction only for an actual symptom, rather than inventing defects, replaying parallel campaigns, or launching a security retest.

- Reviewed: `debugging-strategies`, `regression-hunt`.
- Equivalent: `reproduce-bug`. Focused Chromium replay observed the exact runtime focus failure before any patch; the formal standalone reproduction-record package was not needed.
- Excluded: `diagnosing-bugs`, `parallel-debugging`, `systematic-debugging`.
- Excluded: `post-patch-validation`. The repo skill validates security patches; an ordinary landing focus fix is not that workflow.

### 12-code-review

Basis: Read-only exact branch/source review and approved-spec comparison are in scope; no PR, publication, extra formal comments, broad implementation loop, or separate visual artifact.

- Reviewed: `code-review-excellence`, `differential-review`, `spec-to-code-compliance`.
- Equivalent: `code-review`. Covered by the exact compare, code-review-excellence and spec-to-code source checks; not separately rerun.
- Excluded: `gh-address-comments`, `receiving-code-review`, `requesting-code-review`, `review-walkthrough`, `show-me`, `visual-pr`.
- Excluded: `code-improver`. A broad review-and-write cycle is outside this measured landing polish pass.

### 13-security

Basis: Only defensive source review of local demo data and fixed landing navigation is in scope; no attack paths, scanner/supply-chain work, reports, ownership audits or unrelated stack.

- Reviewed: `audit-context-building`, `security-requirement-extraction`, `sharp-edges`, `threat-mitigation-mapping`.
- Excluded: `agentic-actions-auditor`, `sast-configuration`, `security-best-practices`, `security-ownership-map`, `security-threat-model`, `stride-analysis-patterns`, `supply-chain-risk-auditor`.
- Excluded: `attack-tree-construction`. Attack planning is outside this defensive UI landing review.
- Excluded: `entry-point-analyzer`. The repo skill concerns smart contracts, absent on this landing page.

### 14-database

Basis: No database calls, schemas, migrations, Supabase activation or Prisma work are needed on the public static/local preview surface.

- Excluded: `database-migration`, `postgresql-table-design`, `prisma-8`, `supabase-postgres-best-practices`, `supabase`.

### 15-performance

Basis: Static asset/lifecycle review only unless actual timings are available. No production deploy, Python performance, field-data or Lighthouse claims without evidence.

- Reviewed: `best-practices`, `core-web-vitals`, `performance`, `web-quality-audit`.
- Excluded: `vercel-optimize`.
- Excluded: `python-performance-optimization`. No Python runtime or workload here.

### 16-accessibility

Basis: Source and existing browser evidence for semantics, targets, contrast, keyboard navigation and motion; actual speech/assistive-device results require real AT.

- Reviewed: `accessibility-compliance`, `accessibility`, `better-accessibility`, `wcag-audit-patterns`.
- Deferred / unverified: `screen-reader-testing`. Actual speech was unavailable in the test environment; use the Windows reproduction above. Browser/DOM evidence is not spoken output.

### 17-seo

Basis: Review the public title, description, H1 and native links in source and local renders, plus the scoped schema decision. No growth campaign, programmatic pages, deployment, rich-results or indexation claim.

- Reviewed: `seo-audit`, `seo`, `site-architecture`.
- Excluded: `ai-seo`, `programmatic-seo`.
- Reviewed: `schema`. Local raw and hydrated markup reviewed. A deployed canonical origin, rich-result validation and indexation were not tested or claimed.

### 18-devops

Basis: Neither CI, infrastructure, hosting, deployment, merge, worktree/hardware setup, history change nor production operations were part of this audit.

- Excluded: `cloudflare-deploy`, `deploy-to-vercel`, `deployment-pipeline-design`, `devcontainer-setup`, `finishing-a-development-branch`, `gh-fix-ci`, `git-advanced-workflows`, `github-actions-templates`, `netlify-deploy`, `render-deploy`, `vercel-deploy`.
- Excluded: `using-git-worktrees`. Existing isolated browser fixture was used; no new worktree was needed.

### 19-observability

Basis: No telemetry, dashboards, incidents, distributed services or SLO work authorized.

- Excluded: `distributed-tracing`, `grafana-dashboards`, `prometheus-configuration`, `python-observability`, `sentry`, `slo-implementation`.

### 20-documentation

Basis: Only the scope/evidence ledger is delivered; no external handbook fetch, architecture/product document, API spec or automated release pipeline.

- Reviewed: `writing-for-agents`. Applied to the authorized durable audit/verification ledger only; no instructions changed.
- Excluded: `architecture-decision-records`, `changelog-automation`, `doc-coauthoring`, `openapi-spec-generation`.
- Excluded: `writing-guidelines`. Its fresh external handbook is not needed for the scoped repository ledger.

### 21-product

Basis: Review approved user intent and proof/copy/CTA paths without introducing live claims, telemetry, conversion testing or reaching out to customers.

- Reviewed: `better-writing`, `copywriting`, `cro`, `onboarding`, `product-marketing`, `signup`.
- Reviewed: `copy-editing`. Reviewed the short, approved problem-first hero, prepared-sample labels, actual TXT/Markdown/JSON and no-publication claims.
- Excluded: `ab-testing`, `analytics`, `customer-research`.
- Excluded: `conversion-tracking`. No external pixels, consent, or telemetry were requested or authorized.

### 22-agent-workflows

Basis: Five assigned audit lanes and evidence handoff are sufficient; no new workflow, skill, MCP service, or behavioral instructions authorized.

- Reviewed: `handoff`.
- Equivalent: `dispatching-parallel-agents`. Covered by the five preassigned review lanes with five entries per round.
- Equivalent: `using-superpowers`. Exact tracked skill selection and applicability already handled by the orchestrator.
- Excluded: `build-iterated-agentic-loop`, `define-goal`, `design-control-loop`, `improve-claude-md`, `mcp-builder`, `skill-creator`, `subagent-driven-development`, `writing-skills`.

