# AC-016 · Landing source and evidence plan

AC-016 is staged source, not an accepted landing or a hosted preview. Studio entry links to `/studio/new` and the explicitly fictional, offline example links to `/demo`. The example on the landing uses the same Night Ferry fixture as the demo. These links do not establish live generation, approval or export behavior.

## Reference and design

Inspected Tempo's archived [1440px desktop](https://github.com/ThunderKhan/hera-vedio-clone/blob/53e2bb7babf5879cb0e5e94c3f431e8442610cd3/artifacts/tempo-1440.png) and [390px phone](https://github.com/ThunderKhan/hera-vedio-clone/blob/53e2bb7babf5879cb0e5e94c3f431e8442610cd3/artifacts/tempo-390.png) reduced-motion specimens. Take the spacious opening, prominent central frame and supporting strip on desktop, with a single dominant frame on phone. Do not copy its brand, media, display face, video controls or endorsement claims.

Aftercut uses the established cream surface, local Inter, near-black type and orange actions. The high-contrast ink-on-orange action treatment is inherited from AC-007. One central artboard carries the visual weight; the Night Ferry and Low Signal covers from AC-015 support it. The oversized footer wordmark is decorative. Navigation uses a native disclosure at phone widths, visible focus, and Escape-to-summary behavior. Hover feedback uses interruptible CSS transitions only on fine pointer devices. With reduced motion requested, entry movement, the scroll-linked frame movement and hover movement are absent by design.

## Original campaign art

| Source | Frame and role | Reuse |
| --- | --- | --- |
| [Release board · wide](../../public/landing/release-board-wide.svg) | 1200 × 720, desktop/tablet; angled contact strip shows full desk and metadata card | Original SVG, code-authored for this repository |
| [Release board · close](../../public/landing/release-board-close.svg) | 1200 × 720, phone; tighter frame replaces the desk margin with a central sun | Original SVG, code-authored for this repository |

Both are distributed under the [repository MIT license](../../LICENSE). They are distinct static treatments, not photographs or third-party artwork. The browser's local `picture` source chooses the close frame at phone width. The two treatments have not yet been compared in a rendered Aftercut page.

## Combined verification deferred

1. From a clean integrated checkout, run the locked install and repository checks. The existing AC-001 root smoke test assumes the old one-screen placeholder. Replace those obsolete first-Tab/footer-geometry expectations with checks against the new skip link, navigation and route CTAs; preserve the no-credentials and disclosure checks.
2. Capture 1440px desktop, 768px tablet and 390px phone views, plus 320px overflow and a reduced-motion view. Compare both authored frames in context for crop, contrast and text hierarchy. Check menu and sticky-header offset, and ensure the large footer mark does not crop horizontally.
3. Tab through skip link, each navigation variant, studio CTA, offline sample CTA and disclosure. Verify link destinations, keyboard opening, Escape and summary focus restoration on narrow screens. Verify that reverse scroll and rapid pointer re-entry don't hide content.
4. Compare the landing specimen against the actual offline example and exercise studio entry separately. The real generation path is not an AC-016 proof and must retain its own gate.

**NOT RUN.** No AC-016 tests, rendered Aftercut evidence, deployment, provider calls or final acceptance. AC-015 integrated acceptance remains a prerequisite.
