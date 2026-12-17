# PDF renderer source comparison

Reviewed 2026-12-17 against Aftercut `13f78243e2bbb40f9aa8c4541cbf60131922f706`. This is a source-only decision: no renderer, dependency, hosted function, output, timings or browser tests were added. Keep PDF off.

| Candidate | What the official documentation establishes | What Aftercut would need to prove |
|---|---|---|
| Browser print | [Window.print](https://developer.mozilla.org/en-US/docs/Web/API/Window/print) opens the system print dialog. | It does not return a PDF artifact to the application. Do not relabel a print button as a downloadable PDF. |
| Pinned local Chromium | [DevTools Page.printToPDF](https://chromedevtools.github.io/devtools-protocol/tot/Page/#method-printToPDF) supplies PDF output and a tagged-PDF option. | Candidate for a later authorized local probe only. The present Playwright DevDependency is not a production Chromium service. Prove outbound requests are blocked, correct embedded glyphs, logical order, bounded resource use and non-truncating pagination on an exact engine version. |
| Client PDF library | [pdf-lib font guidance](https://github.com/Hopding/pdf-lib/blob/master/README.md#fonts-and-unicode) documents WinAnsi for core text fonts and a separate custom-font adapter. | No approved renderer dependency or measured shaping/tagging. Text encoding, joining or fallback glyphs are not guaranteed by a successful save. Don't ship a handwritten ASCII or raster-only renderer. |

## Artifact acceptance to verify later

- Use a dedicated approved-public-only document, not the whole workspace or underlying project data. The shared projection allows the selected title, description, hashtags and YouTube tags from one verified revision. Include multiline, multilingual text, inert link-like text in an approved description and a synthetic private sentinel outside those fields.
- Pass a multilingual fixture that includes Latin, Devanagari conjuncts and mixed text. Review and pin a legal self-hosted font choice; [Noto Sans Devanagari's OFL](https://github.com/google/fonts/blob/main/ofl/notosansdevanagari/OFL.txt) is a candidate license, not evidence of embedding, extraction, shaping or coverage of every script. Respect the [W3C tagged reading-order technique](https://www.w3.org/WAI/WCAG22/Techniques/pdf/PDF3.html). Match real selectable text with an independent extraction pass, verify the heading/list reading order and inspect each page for lost or clipped content and missing glyphs.
- For each exact engine and font pin, record page count, bytes, elapsed time and peak memory under a reviewed no-cost threshold. Reject stale approval, outbound access, external resources, active content, raw context, unsupported text and resource-bound failures while retaining edits. No renderer or font is installed by this note.

AC-031 and AC-034 are still unverified. AC-050 additionally needs explicit candidate-level approval and versioned selection before its five-title CSV can be exposed. Do not infer that consent from the current selected-title-only Passport.
