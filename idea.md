# AFTERCUT — Product concept

> The film is finished. The work isn't.

**Status:** Proposal / pre-implementation · **License:** MIT · **Budget:** ₹0

## 1. Purpose

An AI release workspace for filmmakers, musicians and creative studios. Convert existing creative assets into coherent, editable, publish-ready release kits without repetitive prompting, copy-pasting or manual metadata preparation.

- **Primary challenge:** Idea Machine — accept a song/film topic; use a real AI API to generate YouTube titles, description and hashtags.
- **Differentiation:** Multimodal understanding, editorial control, reusable context, platform-aware validation and exports.
- **Stretch:** Release Page and Release Bot as downstream modules, not separate applications. Submit Idea Machine as the selected challenge.
- **Users:** Creators, directors, lyricists, editors, marketing/community teams.
- **Hypothesis:** A unified release workflow saves time and preserves creative intent. Actual studio workflow and adoption remain unverified.

## 2. Experience

```text
Landing → Guest / Sign in → Project → Creative Context → Human approval
       → Release Kit → Edit / Lock / Validate → Export
                                              ├─ Pages (optional)
                                              └─ Relay (optional)
```

| Stage | Requirements |
| --- | --- |
| Landing | Cinematic hero, concise product story, interactive brief-to-kit example, workspace showcase, direct Open Studio CTA, GitHub/MIT footer. No fake metrics/testimonials/pricing. |
| Access | Frictionless guest access to real generation, editing and export; preloaded demo available without API calls. Optional real Google OAuth/passwordless email authentication for persistent accounts. Never require login for review. |
| Projects | Create/open/rename/delete drafts; project type, topic/title, optional creative brief, genre, mood, audience, intent, constraints, credits, release links. Minimum input: topic only. |
| Assets | Optional poster/cover/thumbnail, script/transcript/lyrics (paste/TXT/SRT), prior release examples, media references. Audio transcription and video analysis only if feasible; no assumption that a link has been analysed. |
| Intelligence | Extract structured creative context; show evidence, inferred themes, tone, visual identity/palette, audience hypothesis, spoiler risks, editorial constraints and missing facts. Editable and approvable. |
| Release room | Overview, titles, description, metadata, campaign, export; editable outputs, selection, copy, per-section regeneration, instructions, locks, drafts/history and approximate YouTube desktop/mobile preview. |
| Approval | Preserve human edits and locked content; explicit approval before export/publishing. Warn about invalid or stale outputs after context changes. |
| Export | Copy individual fields/full kit; Markdown/plain text for humans, JSON for integrations, CSV for title candidates. PDF only if useful. |

## 3. Creative intelligence

### Pipeline

1. Normalize and validate inputs; parse text/subtitles, resize images, extract palette locally.
2. Use a vision-capable model for artwork and supplied material; distinguish observations, interpretations and user-confirmed facts.
3. Persist a provider-independent, versioned Creative Context; expose an editable intelligence report.
4. Generate a complete structured release kit using approved context and optional Studio DNA.
5. Apply deterministic platform/schema checks; optionally use AI editorial review for subjective issues; surface uncertainty for human resolution.
6. Regenerate only requested, unlocked sections from compact context; never overwrite approved work silently.

### Context contract (conceptual)

| Entity | Key fields |
| --- | --- |
| Project | ID, type (song/music video/film/anime episode/trailer), name, brief, assets, credits, links, constraints, status |
| Asset | ID, type, source, metadata; private by default |
| Creative Context | Project facts with source references, themes, narrative, tone, genre, visual observations/palette, audience hypotheses, spoiler boundaries, editorial preferences, unknowns, version |
| Studio DNA | User-supplied approved examples, extracted style rules with evidence, preferred/forbidden language, user corrections |
| Release Kit | Context version, title candidates, selected title, description, hashtags, video tags, campaign drafts, validation issues, locks, approval status |
| Generation | Provider/model, prompt/schema version, context version, latency, usage when available, status/error |
| Release version | Snapshot of approved/edited content; restore and compare where feasible |

**Studio DNA:** reusable editorial identity derived from previous releases; inspectable/editable rules, no invented numerical style scores.

**Creative Lock:** preserve selected titles, descriptions or other approved fields across regeneration. Flag conflicts rather than overriding locks.

**Spoiler awareness:** distinguish private narrative details from promotional material; use explicit user constraints and review, not guaranteed automatic spoiler detection.

### Release kit

| Output | Requirements |
| --- | --- |
| Titles | 3–5 distinct strategies (cinematic, emotional, curiosity, search-oriented, minimalist); rationale and intended appeal; select up to 3 experiment candidates; no fake CTR/SEO predictions. |
| Description | Hook, spoiler-safe synopsis, verified credits/links where supplied; omit/flag unknowns. |
| Hashtags | Relevant public hashtags; normalize/deduplicate. |
| Video tags | Separate YouTube metadata keywords; comma-separated export; relevance over keyword stuffing. |
| Campaign (enhancement) | Platform-specific announcement drafts for Discord, Telegram, X and YouTube Community as useful. |
| Validation | Current platform limits, required fields, formatting, duplicates, unsupported claims, spoilers, consistency. Objective rules in code; subjective checks are advisory. |

Prepare candidates for real platform experiments; do not claim to run A/B tests or measure engagement without an actual integration and data.

## 4. Extensions

- **AFTERCUT / Pages:** generate a shareable release microsite from approved kit, artwork, trailer/player, credits and streaming links. Responsive template, explicit publication, persistent storage; no private assets exposed by default.
- **AFTERCUT / Relay:** monitor YouTube uploads (feed/API, subject to verified support), match approved projects, distribute announcements via Discord webhook or Telegram bot; explicit enablement, idempotency/deduplication, retries, delivery logs and failure handling.
- Both consume the same approved data contract; neither may jeopardize the core submission.

## 5. Visual & interaction direction

Editorial, cinematic, creative-studio identity; not generic gradient-heavy AI SaaS or a CRM.

- Paper/off-white (#E8E7E2), ink (#141414), signal red (#DC2626), muted gray, white; provisional palette.
- Oversized expressive typography, generous whitespace, restrained grain, monochrome accents, media-first compositions; original identity inspired by editorial/film design.
- Focused dark production workspace; landing and login may use contrasting editorial treatment.
- Consistent tokens, spacing, accessible contrast, keyboard navigation, focus states, responsive layout, reduced motion; purposeful micro-interactions.
- Explicit empty/loading/progress/error/quota/success states; no fake live data or nonfunctional controls.
- Login concept: "Back to the studio"; Google/email options and prominent guest path, only when wired.

### Routes (proposed)

| Route | Purpose |
| --- | --- |
| `/` | Landing |
| `/studio`, `/studio/new` | Projects, create project |
| `/studio/project/[id]` | Inputs, intelligence, release editor |
| `/demo` | Clearly labelled example project |
| `/login`, `/settings` | Optional auth/preferences |
| `/release/[slug]` | Optional public release page |
| `/studio/relay` | Optional automation |

## 6. Architecture

Modular monolith; no unnecessary agents, microservices or infrastructure.

| Layer | Proposed implementation |
| --- | --- |
| UI | Next.js, React, TypeScript, Tailwind, custom components, Motion |
| Server | Next.js server routes; project, generation, approval and export services |
| AI | Capability-aware provider interface; versioned prompts, structured JSON generation, Zod validation, bounded retries, actionable errors |
| Persistence | IndexedDB for guest drafts/context/history; optional Supabase Auth/Postgres/storage for authenticated persistence and public pages |
| Local compute | File parsing, palette extraction, character/format checks, string similarity, previews, exports |
| QA | Vitest, Playwright, mocked provider tests + bounded live eval |
| Delivery | GitHub Actions, free eligible hosting (Vercel candidate), hosting subdomain |

Data flows through normalized contracts: UI → application services → AI adapter → schema/rule validation → persisted context/kit → export/adapters.

## 7. Zero-budget inference

| Capability | Candidate |
| --- | --- |
| Vision + structured text | Gemini free-tier multimodal model (Hydrogen/Flash-Lite candidates discussed; exact available IDs/quotas to verify) |
| Text fallback | Groq GPT-OSS 120B/20B, subject to availability |
| Transcription (optional) | Groq Whisper Large V3 |
| Alternative (optional) | OpenRouter free models |
| Local fallback (future) | Compatible local inference; benchmark before committing |

- Start with one verified Gemini integration; add text fallback only after core works. Verify actual model IDs, multimodal support, JSON compliance, free quotas, terms and latency with a small real probe.
- Target 2–3 calls for initial analysis/generation/review; cache context; subsequent regeneration uses compact context. No repeated asset uploads or LLM calls for deterministic work.
- Do not enable paid fallback/billing. Bound input size, output tokens, concurrency, retries and public demo usage; degrade to text-only with explicit disclosure if vision unavailable.
- Handle quota exhaustion with useful errors/retry guidance and a clearly labelled offline sample. Never represent fixture output as live inference.
- Free-tier providers may process submitted content under product-improvement terms; demo only public/fictional/licensed assets. Real studio use requires approved data handling.
- Keep secrets server-side; no keys in repo/browser/logs; validate file type/size, sanitize content, treat uploaded text as untrusted data, restrict external fetches, isolate projects, enforce authorization for cloud storage, redact sensitive logs.
- Hosting/auth/storage must remain within eligible free allowances; verify terms before deployment. No claim of guaranteed unlimited free service.

## 8. Quality & evaluation

Build a small reproducible dataset (~15 fictional cases: anime, music, films, trailers, edge cases). Measure real outcomes, not fabricated scores.

- Schema validity, current platform rules, duplicate detection, title diversity, context relevance, unsupported claims, spoiler leakage, latency and usage/cost where measurable.
- Separate deterministic automated checks from human editorial judgments; publish test methodology, measured results and limitations.
- Test minimal text input, image+text, malformed inputs, provider errors/quota, locks, partial regeneration, exports, persistence, mobile and keyboard flows.
- Mock providers in CI; live calls only under explicit bounded budget. Provide real-generation demo recording as fallback evidence.

## 9. Scope & execution order

| Priority | Work | Exit criterion |
| --- | --- | --- |
| P0 | Research studio/public examples; validate provider; scaffold and CI | Working inference probe, confirmed contracts, no spend |
| P0 | Core Idea Machine | Topic → real AI → valid title/description/hashtags → copy/export |
| P1 | Multimodal context/report + Studio DNA | Optional artwork/text enrichment, editable context and grounded outputs |
| P1 | Release room | Tags, title candidates, edit/lock/regenerate, validation, preview, draft persistence |
| P1 | Landing, guest demo, QA, deployment | Reviewer can immediately use real core flow; graceful failure and documented tests |
| P2 | Auth/cloud persistence | Real sign-in and protected saved projects; guest remains available |
| P2 | Pages | Approved kit → working public release microsite |
| P3 | Relay | New upload → matched approved announcement → reliable delivery |
| Final | README, evaluation, recording, submission | Reproducible setup and clear evidence of working product |

Original challenge suggests 3–4 hours; broader scope is voluntary. Earlier rough estimates: ~11h focused core, ~20–23h full vision, not guarantees. Cut stretch work first; functionality, reliability and reviewer experience outrank feature count.

## 10. Delivery & success

- Public MIT repository; meaningful commits; concise README with setup, environment variables, architecture, usage, limitations and test commands.
- Working live deployment or 1–2 minute screen recording; ideally both. Demonstrate real AI generation, context approval, edit/lock/regeneration, validation and export; extensions only if working.
- Submission: 3–5 lines explaining implementation and future improvements; honest list of tools used (including AI coding tools).
- Target: useful release kit from a single topic, immediate guest access, meaningful differentiation, no mandatory paid APIs, no fake results.
- Future production measures: time saved per release, proportion of output accepted after editorial review, repeat usage; collect evidence before claiming improvement.

## 11. Open decisions

- Actual studio workflows, brand references and distribution needs (public research; do not assume internal access).
- Verified model availability, quotas, latency, quality and data terms; deployment eligibility.
- Final data contracts, upload limits, auth/provider configuration, design tokens and acceptance tests.
- Whether Pages/Relay, audio/video ingestion, PDF export and cloud accounts fit the time budget.
- Private recruitment details and personalized submission links must stay out of this public repository.

This document is a product concept, not a claim of implemented features. Update decisions as evidence and implementation progress.
