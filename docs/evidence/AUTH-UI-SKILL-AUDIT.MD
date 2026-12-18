# Aftercut account UI skill audit

Scope: `/login` and `/signup` only on `review/aftercut-inline-auth-validation`. Site artwork, landing, Studio, the user-approved transitions, auth endpoints, capability gates and registration settings were not changed by this audit.

- Inventory: `git ls-tree -r --name-only ec4de0d43c976d29c7ab4bfd5d2170573073d3e4 -- .agents`, restricted to the tracked `/SKILL.md` paths in `.agents/skills`. There are **219 unique skills in 22 groups**.
- Dispositions: **29 prior exact**, **5 prior equivalent (not exact reruns)**, **19 newly reviewed at applicable scope**, **166 excluded**. Each key appears once with a disposition in the inventory. A source or evidence review is not a claim that the skill's full workflow ran.
- The one app polish change is [`ec4de0d`](https://github.com/ThunderKhan/aftercut/commit/ec4de0d43c976d29c7ab4bfd5d2170573073d3e4): an unhydrated form no longer exposes an inert custom password eye. The real custom toggle still appears after hydration, and Edge's native eye is not suppressed before hydration. CSS plus the existing auth navigation spec only. This ledger is a separate documentation commit. No merge, deploy, or auth activation.

## Verification

| Revision | Observation | Limit |
| --- | --- | --- |
| `ec4de0d` | Focused local Chromium: both hydrated pages show a 44×44 keyboard-operable eye that reveals/remasks without changing the value. Removing the real hydration marker hid the eye and removed it from focus without moving its box. True no-JavaScript login hid the eye and retained native validation and password masking. | Signup marker check is not a true no-JavaScript signup test. No native Edge or screen-reader run, and no full suite at this code revision. |
| `976b9d8` | Earlier exact-head auth result was 14/15, with one populated-link timeout. A separate bounded Chromium replay passed populated links both ways (1.67s/0.29s), leaving destination fields empty and making no snapshot or auth POST. | Rerun is not a 15/15 full-suite pass. Optional no-JavaScript signup timed out before the DOM/submission; no transport claim for that case. |
| `c56a82d` | Historical local 28/28 targeted Chromium run and measured motion frames. | Not a current full-suite or production result. |

## Resume only on new evidence

1. Recheck the branch and exact source revision; keep auth credentials and preview input out of artifacts.
2. Verify the git inventory if its files change, then update the single relevant row, not the entire audit.
3. Prioritize a reproducible defect, not a second round of churn. Candidates only: email-link-only owner-preview guidance could name the actual “Email me a sign-in link” control; check sticky touch hover or a focus-only skip link only if they cause a real issue; measure hidden/eager decorative artwork on a production-like mobile trace before changing it.
4. Record the exact SHA, route, browser or source mode, result and limitation for each new check. Do not turn no-JavaScript signup, native Edge, actual speech, field vitals, or live OAuth into passing claims without observing them.

## New scoped reviews

| Skill | Evidence mode | /login and /signup result |
| --- | --- | --- |
| `charles-color-analysis` | Reviewed | Exact CSS contrast passed for field edges (3.18:1 canvas / 3.46:1 fill), labels, focus and errors; art/provider marks unchanged. |
| `screen-reader-testing` | Source/DOM only | Labels, error descriptions, first-invalid focus and polite status reviewed; no NVDA/VoiceOver speech or route-announcement test available. |
| `react-view-transitions` | Reviewed | Keep user's native cover and landing dissolve. Existing bypasses and cleanup are appropriate; no second React wrapper or experimental Next setting. |
| `spec-to-code-compliance` | Scoped source review | Guest access and feature gates match intent. Older spec omits signup/password preview; no UI or live-auth change is warranted. Not a formal compliance campaign. |
| `post-patch-validation` | Chromium verified | Exact ec4de0d: both pages preserve keyboard reveal/remask and 44px geometry; missing hydration marker hid/removed focus from custom eye. Actual no-JS login passed; true no-JS signup/Edge not verified. |
| `web-design-guidelines` | Source review | Pinned repo interface guidelines checked. Optional focus-only skip link with two repeated header links; no demonstrated keyboard blocker. Keep unnamed dormant fields. |
| `nextjs-app-router-patterns` | Source review | Dynamic Server Component gates, client form/animation islands, no raw query echo. No App Router migration or endpoint change warranted. |
| `animation-performance` | Source review | Existing route effects animate transform/opacity with stationary old snapshot and no per-frame React updates. No device/frame-time trace. |
| `web-quality-audit` | Scoped review | Actual prior Chromium evidence and source used; no Lighthouse/axe/AT, field data, external upload or live auth. Eager artwork in hidden contexts is an unmeasured watch item. |
| `design-md` | Scoped source comparison | Approved DESIGN.MD is the authority; deliberate auth variants retained. Studio/marketing-only rules and Stitch export do not apply. |
| `state-machine` | Source-derived state review | Checked eight reachable route/gate profiles for validation, status/reveal and email-mode reset. No actual workbench, package or network; no inconsistent state found. |
| `composition-patterns` | Source review | Shared server shell via children and explicit mode; selective client islands. Ignored optional link className is a future type cleanup, not a current defect. |
| `review-animations` | Source and prior tests | Preserve approved 420 ms cover and 240 ms dissolve. Pointer-gating button hover is optional if a touch-sticking issue can be reproduced; no device trace. |
| `better-writing` | Source review | Approved copy clear. In an email-link-only owner preview, wording could point directly to “Email me a sign-in link”; optional, not a live reproduced issue. |
| `charles-design-laws` | Source review | Intentional primary, Google, and guest hierarchy; account-specific fields and grouped errors. No rendered first-impression test or changes. |
| `react-state-management` | Source review | Credentials are native field values, not stored globally. Reveal/errors/guidance remain local; email mode resets them and unmounts password. Native transition handle is only transient animation state. |
| `security-best-practices` | Defensive source review | Only mode/availability is serialized. Dormant fields are unnamed and actionless; live routes use fixed POSTs and populated auth bypasses snapshots. No scanners, endpoint calls, live auth, or production security claims. |
| `core-web-vitals` | Measurement planning only | Source identifies heading/selected art, cold nav and image-load candidates. No lab trace, CrUX, or measured LCP/INP/CLS; no speculative changes. |
| `writing-for-agents` | Applied to ledger | Record one disposition per tracked key, scoped observations, and exact evidence revisions; resume only on an open evidence-triggered item. |

## Group totals

| Group | Count | Prior exact | Prior equivalent | New scoped | Excluded |
| --- | ---: | ---: | ---: | ---: | ---: |
| 01-design | 19 | 4 | 0 | 1 | 14 |
| 02-anti-slop | 8 | 8 | 0 | 0 | 0 |
| 03-typography-color | 4 | 0 | 3 | 1 | 0 |
| 04-motion | 15 | 1 | 0 | 3 | 11 |
| 05-ui-ux | 15 | 1 | 0 | 3 | 11 |
| 06-frontend | 10 | 1 | 1 | 3 | 5 |
| 07-backend | 16 | 0 | 0 | 0 | 16 |
| 08-architecture | 6 | 0 | 0 | 0 | 6 |
| 09-engineering | 15 | 1 | 0 | 0 | 14 |
| 10-testing | 12 | 1 | 0 | 0 | 11 |
| 11-debugging | 7 | 1 | 0 | 1 | 5 |
| 12-code-review | 11 | 1 | 0 | 1 | 9 |
| 13-security | 13 | 1 | 0 | 1 | 11 |
| 14-database | 5 | 0 | 0 | 0 | 5 |
| 15-performance | 6 | 1 | 0 | 2 | 3 |
| 16-accessibility | 5 | 3 | 1 | 1 | 0 |
| 17-seo | 6 | 1 | 0 | 0 | 5 |
| 18-devops | 12 | 0 | 0 | 0 | 12 |
| 19-observability | 6 | 0 | 0 | 0 | 6 |
| 20-documentation | 6 | 0 | 0 | 1 | 5 |
| 21-product | 11 | 4 | 0 | 1 | 6 |
| 22-agent-workflows | 11 | 0 | 0 | 0 | 11 |
| **Total** | **219** | **29** | **5** | **19** | **166** |

## Complete inventory and dispositions

Keys below expand as `.agents/skills/<group>/<key>/SKILL.md`. Prior equivalent means the issue was already checked under another method; it does not imply that this particular package ran.

### 01-design

- Prior exact: `design-system`, `frontend-design`, `ui-styling`, `ui-ux-pro-max`.
- Newly reviewed: `design-md`.
- Excluded: `banner-design`, `canvas-design`, `code-to-design`, `design`, `enhance-prompt`, `extract-design-md`, `figma-designer`, `generate-design`, `landing-page-design`, `manage-design-system`, `theme-factory`. Creates, remixes, extracts, or manages a new design system, theme, prompt, or visual artifact; existing auth identity is approved.
- Excluded: `brand-guidelines`. This actual package prescribes Anthropic branding (fonts and colors), not Aftercut's approved design guide.
- Excluded: `brand`. Brand Guidelines and Design MD cover the approved brand; no new identity.
- Excluded: `hue`. Existing public palette; Charles Color Analysis covers field, focus, error, and copy contrast.

### 02-anti-slop

- Prior exact: `anti-ui-slop`, `charles-polish`, `charles-unreasonable-craft`, `charles-unslop`, `hallmark`, `impeccable`, `taste-skill`, `unslop`.

### 03-typography-color

- Prior equivalent: `better-colors`. Earlier auth color/contrast pass; same findings measured more precisely with Charles Color Analysis.
- Prior equivalent: `better-layout`. Earlier auth responsive layout/fit pass; separate logo artwork behavior stays approved.
- Prior equivalent: `better-typography`. Earlier type/label review covered scale, 16px inputs, and existing hierarchy.
- Newly reviewed: `charles-color-analysis`.

### 04-motion

- Prior exact: `animate`.
- Newly reviewed: `animation-performance`, `react-view-transitions`, `review-animations`.
- Excluded: `animation-vocabulary`, `better-motion`, `charles-ux-animation`, `emil-design-eng`, `find-animation-opportunities`, `improve-animations`, `motion-web`. Overlapping animation guidance is represented by the existing animate pass and the focused React View Transitions, animation performance, and animation review lanes; do not change approved choreography.
- Excluded: `choreograph`. No new sequence or choreography wanted; the existing single cover is approved.
- Excluded: `gestures`. No drag/gesture on auth; preserve standard keyboard/focus/scroll behavior.
- Excluded: `remove-animations`. User explicitly approved native auth cover and reduced-motion bypass; do not remove it.
- Excluded: `scroll-craft`. Auth does not need scroll-driven animation; previous landing scroll work is out of scope.

### 05-ui-ux

- Prior exact: `design-system-patterns`.
- Newly reviewed: `charles-design-laws`, `state-machine`, `web-design-guidelines`.
- Excluded: `better-interface`, `better-ui`, `build-design`, `charles-design-tips`, `charles-hero-mockups`, `explain-interface`, `interface-design`, `interface-review`, `ui-design`, `ui-radar`, `variant`. Overlaps the selected UI/system/interaction review or is a new design, mockup, variant, or explanation rather than a needed change to approved auth pages.

### 06-frontend

- Prior exact: `narrow-react-prop-types`.
- Prior equivalent: `react-best-practices`. Earlier React boundaries/performance pass covered server/client split and evidence.
- Newly reviewed: `composition-patterns`, `nextjs-app-router-patterns`, `react-state-management`.
- Excluded: `modern-javascript-patterns`, `react-modernization`, `typescript-advanced-types`. Would replace libraries or do broad frontend refactoring, modernization, or types work; scoped patterns/type/state review covers the actual shared auth component.
- Excluded: `shadcn`. The pages use CSS Modules and native controls; no component library adoption.
- Excluded: `tailwind-design-system`. CSS Module auth surface, not a Tailwind design-system migration.

### 07-backend

- Excluded: `api-design-principles`, `async-python-patterns`, `error-handling-patterns`, `nodejs-backend-patterns`, `python-anti-patterns`, `python-background-jobs`, `python-code-style`, `python-configuration`, `python-design-patterns`, `python-error-handling`, `python-packaging`, `python-project-structure`, `python-resilience`, `python-resource-management`, `python-type-safety`, `uv-package-manager`. Server/API/Python/Node/package work is out of scope; no auth gate, endpoint, storage, or provider change.

### 08-architecture

- Excluded: `architecture-patterns`, `codebase-design`, `dependency-upgrade`, `domain-modeling`, `improve-codebase-architecture`, `monorepo-management`. No architecture, new abstraction, dependency upgrade, domain modeling, or monorepo change is authorized by this UI-only audit.

### 09-engineering

- Prior exact: `verification-before-completion`.
- Excluded: `ask-matt`, `brainstorming`, `executing-plans`, `grill-me`, `grill-with-docs`, `grilling`, `implement-spec`, `implement`, `rpi`, `setup-matt-pocock-skills`, `to-spec`, `to-tickets`, `wayfinder`, `writing-plans`. Project planning, spec/ticket creation, process installation and iteration workflows are not needed for this focused existing-page review.

### 10-testing

- Prior exact: `e2e-testing-patterns`.
- Excluded: `coverage-analysis`. This repository skill is fuzzing-coverage analysis, not necessary for UI review.
- Excluded: `javascript-testing-patterns`, `mutation-testing`, `property-based-testing`, `tdd`, `test-driven-development`. Overlapping tooling or heavyweight/mutation/fuzz/type-specific test workflow; reuse focused existing Chromium and form evidence rather than duplicate runs or install unrelated tooling.
- Excluded: `playwright-interactive`. Same real Chromium evidence; no additional interactive campaign justified.
- Excluded: `playwright`. Existing focused Chromium/Playwright evidence and Post-Patch Validation cover actual paths; do not run a duplicate suite.
- Excluded: `python-testing-patterns`. No Python surface.
- Excluded: `screenshot`. Current visual/bounding-box evidence is enough; no standalone screenshot deliverable requested.
- Excluded: `webapp-testing`. Covered by the existing exact-head browser checks; no duplicate broad run.

### 11-debugging

- Prior exact: `regression-hunt`.
- Newly reviewed: `post-patch-validation`.
- Excluded: `debugging-strategies`, `diagnosing-bugs`, `parallel-debugging`, `reproduce-bug`, `systematic-debugging`. No unresolved reproduced product defect needs another diagnosis campaign; Regression Hunt and Post-Patch Validation are the scoped methods.

### 12-code-review

- Prior exact: `differential-review`.
- Newly reviewed: `spec-to-code-compliance`.
- Excluded: `code-improver`, `code-review-excellence`, `code-review`, `gh-address-comments`, `receiving-code-review`, `requesting-code-review`, `review-walkthrough`, `show-me`, `visual-pr`. Duplicates scoped diff/spec review or requires an explicitly requested PR/review artifact, comments, outside review, or broad edits.

### 13-security

- Prior exact: `sharp-edges`.
- Newly reviewed: `security-best-practices`.
- Excluded: `agentic-actions-auditor`, `attack-tree-construction`, `audit-context-building`, `entry-point-analyzer`, `sast-configuration`, `security-ownership-map`, `security-requirement-extraction`, `security-threat-model`, `stride-analysis-patterns`, `supply-chain-risk-auditor`, `threat-mitigation-mapping`. Out-of-scope offensive, infrastructure, supply-chain, ownership, threat-model, or broad security-campaign activity, or duplicates the limited defensive auth-source check; no live auth or scanning.

### 14-database

- Excluded: `database-migration`, `postgresql-table-design`, `prisma-8`, `supabase-postgres-best-practices`, `supabase`. No database, migration, storage, or Supabase setup work was requested or authorized.

### 15-performance

- Prior exact: `performance`.
- Newly reviewed: `core-web-vitals`, `web-quality-audit`.
- Excluded: `best-practices`, `python-performance-optimization`, `vercel-optimize`. Duplicates scoped performance, web-quality, and vitals review or depends on Python/Vercel work outside approved scope.

### 16-accessibility

- Prior exact: `accessibility`, `better-accessibility`, `wcag-audit-patterns`.
- Prior equivalent: `accessibility-compliance`. Prior accessibility, WCAG, form, and focus review already covers the same checks; no formal certification.
- Newly reviewed: `screen-reader-testing`.

### 17-seo

- Prior exact: `seo-audit`.
- Excluded: `ai-seo`, `programmatic-seo`, `schema`, `site-architecture`. These account routes intentionally use noindex/nofollow; no SEO expansion, schema, or discovery work requested.
- Excluded: `seo`. Explicit noindex/follow gating confirmed by SEO Audit; no discoverability changes.

### 18-devops

- Excluded: `cloudflare-deploy`, `deploy-to-vercel`, `deployment-pipeline-design`, `devcontainer-setup`, `finishing-a-development-branch`, `gh-fix-ci`, `git-advanced-workflows`, `github-actions-templates`, `netlify-deploy`, `render-deploy`, `using-git-worktrees`, `vercel-deploy`. No branch creation, CI change, release, deploy, environment provisioning, or Git operations beyond authorized review updates.

### 19-observability

- Excluded: `distributed-tracing`, `grafana-dashboards`, `prometheus-configuration`, `python-observability`, `sentry`, `slo-implementation`. Telemetry, monitoring, tracing, dashboards or Sentry would affect data/services; not authorized for account UI review.

### 20-documentation

- Newly reviewed: `writing-for-agents`.
- Excluded: `architecture-decision-records`, `changelog-automation`, `doc-coauthoring`, `openapi-spec-generation`, `writing-guidelines`. No new architecture records, API specs, changelog, or broad documentation-authoring deliverable; only the review ledger is in scope.

### 21-product

- Prior exact: `copy-editing`, `cro`, `onboarding`, `signup`.
- Newly reviewed: `better-writing`.
- Excluded: `ab-testing`, `analytics`, `conversion-tracking`, `customer-research`, `product-marketing`. Overlap with copy/signup/onboarding/CRO or would introduce marketing, analytics, tracking, experiments, or research outside approved UX.
- Excluded: `copywriting`. Approved account copy is already covered; no new marketing or promotional copy.

### 22-agent-workflows

- Excluded: `build-iterated-agentic-loop`, `define-goal`, `design-control-loop`, `dispatching-parallel-agents`, `handoff`, `improve-claude-md`, `mcp-builder`, `skill-creator`, `subagent-driven-development`, `using-superpowers`, `writing-skills`. This is an auth UI audit, not a new agent workflow, integration, template, prompt, skill, or instructions project.

