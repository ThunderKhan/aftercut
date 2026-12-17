# AC-007 · Studio entry verification

[AC-007](../../tickets/AC-007-prove-typography-and-focus-on-the-studio-entry.md) covers the typography, focus and color proof at `/studio/new`. The brief input accepts keyboard entry; this specimen does not save input, generate content or switch themes.

## Review the renders

- [1440 × 900 · desktop](desktop.png)
- [390 × 844 · phone](phone.png)

Both captures show keyboard focus on the release topic input. The browser also tested at widths 320 and 768. The foundation's existing / route still passes its original desktop and phone E2E smoke checks.

## Font and contrast

Inter Variable is bundled locally through the locked Fontsource package, inherited from AC-001. It is licensed under the SIL Open Font License 1.1; see the [bundled notice](../../public/inter-OFL.txt), [upstream license](https://github.com/rsms/inter/blob/v4.1/LICENSE.txt), and [release](https://github.com/rsms/inter/releases/tag/v4.1). Editorial scale: 72 px desktop, 60 px tablet, 40 px phone at standard browser zoom; 16 px input text and a 44 px action target.

Relative-luminance calculations use the [WCAG text-contrast method](https://www.w3.org/WAI/WCAG22/Understanding/contrast-minimum.html). Playwright also calculates contrast from rendered computed styles instead of only checking token strings.

| Text or indicator | Foreground / surface | Ratio |
| --- | --- | ---: |
| Primary action | #0E0E0F / #EC4E02 | 5.20:1 |
| Primary action, hover | #0E0E0F / #EB5809 | 5.45:1 |
| White on default orange, rejected | #FFFFFF / #EC4E02 | 3.71:1 |
| Eyebrow and focus ring | #A33300 / #F6F5F4 | 6.36:1 |
| Brief labels and input placeholder | #61646B / #FFFFFF | 5.93:1 |
| Workspace headings | #F6F5F4 / #232120 | 14.72:1 |
| Workspace secondary text | #CBC2B9 / #232120 | 9.13:1 |
| Workspace marked label | #FFAC78 / #232120 | 8.72:1 |

## Reproduce

From a clean checkout, use AC-001's locked install and run `npm run check`. On 2026-12-17 UTC, the full run passed on Node 24.24.0, Playwright 1.66.0 and Chromium 158, including 5 unit tests and 6 production browser tests (2 shell, 4 entry). Static build rendered both routes. Browser checks cover local font loading with remote fonts rejected, no horizontal overflow, reduced motion, normal text contrast, keyboard tab order, visible outline, skip link, CTA-to-input focus and preview input reset. The dark panel is a specimen, not an app theme setting. No Safari, Firefox, hardware phone or screen-reader runs.
