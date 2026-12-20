# AC-049 offline Chromium probe

**Local fixture only. PDF remains disabled.** This tests a headless engine, not a download feature, hosted runtime, PDF/UA conformance, or compatibility with every script or viewer. See the [source comparison](PDF-RENDER-BOUNDARIES.md) for the unresolved delivery choices.

## Repeat without downloads

From the repository root with existing locked development dependencies, provide absolute paths to an existing local Chromium 158.0.8127.0 headless executable and the two original OFL font files shown below. The script checks the font hashes, bounds the fixture and uses no site, app route or provider. Run it in a disposable isolated shell, not in a privileged browser session. The 50-second process-group deadline is part of the Linux harness.

```sh
export AFTERCUT_PDF_CHROMIUM=/absolute/path/to/chrome-headless-shell
export AFTERCUT_PDF_LATIN_FONT=/usr/share/fonts/truetype/noto/NotoSans-Regular.ttf
export AFTERCUT_PDF_HINDI_FONT=/usr/share/fonts/truetype/noto/NotoSansDevanagari-Regular.ttf
out=$(mktemp -d)
timeout --kill-after=3s 50s node docs/evidence/AC-049/benchmark.mjs "$out"
pdfinfo "$out/aftercut-synthetic-en-hi.pdf"
pdffonts "$out/aftercut-synthetic-en-hi.pdf"
pdftotext -layout -enc UTF-8 "$out/aftercut-synthetic-en-hi.pdf" "$out/extracted.txt"
pdftoppm -r 95 -png "$out/aftercut-synthetic-en-hi.pdf" "$out/proof-page"
```

The font binaries are not in the repository. Their embedded license records say SIL OFL 1.1 and OS/2 `fsType=0`. Noto Sans 2.004 SHA-256: `89c3c497f618fdaa0b2d1e98fef93582f28c71debd2c4a8cdf41f190ced2909d`. Noto Sans Devanagari 2.001 SHA-256: `79a470365ccb210fa3c7d8d8ff2e005ef9d983cfd067f735a0caf7e15070ca9f`.

## What was measured

2026-12-20, cloud Linux, Chromium 158.0.8127.0 and Node 24.24.0. The checked-in approval projection accepted a synthetic four-field, 3,603-character English/Hindi description with 24 ordered markers. It rejected unapproved and stale revisions and angle-bracket markup. The fixture-only script check rejected a deliberately unsupported script character. The PDF document receives only approved fields as DOM text, not the containing record or its fictional privacy canaries. Fonts are encoded as in-memory data URLs; Playwright blocks requests/service workers, and Chromium uses DNS deny-all. **No document network requests were observed.**

- **Two A4 pages, 31,319 bytes** in three measured runs; launch through PDF creation **534–613 ms**, of which **24–56 ms** was the print call. Timers use Node monotonic time and exclude projection bundling and artifact inspection.
- CDP identified four Chromium processes. Two post-print Linux RSS snapshots summed to **337,224–338,084 KiB (~329–330 MiB)** including the browser, renderer, GPU and network service; this may double-count shared pages and is not peak memory. The initial process-tree sampler yielded no valid sample. CDP cumulative process CPU was **0.57–0.60 s** for those runs. These are observations, not bounds or host quota evidence.
- Poppler 25.03.0 reported a tagged document and precisely two subset-embedded fonts with Unicode maps. Extracted text preserved all 24 markers in order, exact selected title, bilingual phrases, metadata labels and visible inert URL text. Neither fictional private canaries nor unsafe markup appeared.
- Both rasterized pages were visually inspected: no obvious clipped text, missing glyphs, or lost paragraphs at the page break. Independent `pypdf` inspection found one H1, three H2, two lists and four list items, no form or action catalog, and no page annotations. This is not a full assistive-technology or PDF/UA test.

Real production launch, supported host cold boot and peak memory, production font packaging/notices, broader scripts/viewers, export integration and dependency/privacy review are all unverified. The source and product gates in AC-031, AC-034, and AC-051 remain. Do not link this benchmark to the product export action or interpret an inert link as an approved external URL.
