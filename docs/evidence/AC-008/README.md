# AC-008 · Local AI identity evidence

## Scope

`/identity-preview` is a labelled offline specimen, not a rollout or a live generation test. It presents the same listed third-party model through the OpenRouter API identity on light/dark surfaces, a Groq/OpenAI example with neutral marks, and a previously unknown model. OpenRouter identifies the API router; this specimen does not assert which upstream service runs the model. Model display text, model developer and the raw model ID have separate fields.

## Asset provenance

Official material checked December 17, 2026. See the [pinned asset manifest](../../../src/services/identity/asset-manifest.ts) for exact byte hashes, source URLs and viewBox dimensions. The two OpenRouter glyphs are the unmodified SVGs from the [OpenRouter brand kit](https://openrouter.ai/brand/). The kit offers Grape for light backgrounds and Volt for dark backgrounds and prohibits stretching, recoloring or remixing. The marks identify OpenRouter only; there is no affiliation or endorsement claim, and their rights remain with OpenRouter, Inc. The project-authored generic neutral glyph is covered by [Aftercut's MIT license](../../../LICENSE) and is not a third-party mark.

The [Groq trademark policy](https://groq.com/trademark-policy) and [OpenAI brand guidelines](https://openai.com/brand/) do not provide a basis here to ship their UI marks. No permitted family/developer mark was established for the other catalogue examples, so they use generic neutral marks and exact text. Known display labels come from the [Groq model listing](https://console.groq.com/docs/model/openai/gpt-oss-20b), [Gemini model listing](https://aistudio.google.com/docs/models/gemini-3.1-flash-lite) and OpenRouter listings for [LFM3-1.7B `(free)`](https://openrouter.ai/liquid/lfm-3-1.7b:free) and [gpt-oss-20b](https://openrouter.ai/openai/gpt-oss-20b). The model catalogue data does not make an availability, data-policy or free-tier eligibility claim.

## Verification route

- `npm run test -- tests/inference-identity.test.ts`: the repository's identity resolver never derives asset paths from input. Positive and negative tests check labels, theme variants, fallback, own keys, bounded SVG validation and local asset hash/dimension readback. Closed profile: one SVG root with numeric geometry, inline paths and local solid paint only; unsupported input is rejected rather than transformed.
- After a production build, `npm run test:e2e -- e2e/inference-identity.spec.ts`: exact names in both themes, rendered SVGs, mobile overflow, reduced-motion preference, keyboard focus and all requested image origins/paths. Captures phone and desktop screenshots in the workspace CI artifact.
- `npm run check`: workspace lint/typecheck/tests/build/secret checks, using the resolved AC-001 toolchain.
- No credentials, provider calls, deployment or production selector integration in this ticket.
