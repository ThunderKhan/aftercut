# Landing editorial revision

Self-authored under explicit creative delegation. This candidate revises the landing only; acceptance is still pending. Prior landing and art remain available at `51bf59957281cecb0e5f3a2793b97839bd25ec03`.

## Direction

- **Product:** An editorial workspace for preparing the copy that accompanies a film or record.
- **Character:** Precise, tactile, restrained.
- **World:** Warm editing paper against the charcoal of a contact-print board.
- **Moment:** One prominent fictional film still becomes a real, readable brief and set of example metadata farther down the page.
- **Signature:** The cut line between the source brief and the selected copy draws into register as the comparison enters view. This motion is decorative; the content is already visible.

Concept: The landing reads like a handoff between an edit room and the person preparing a release. It rules out autoplay, fake generation states, counters, floating effects and repeating SaaS cards.

## Design decisions

- On desktop, keep the product proposition to the left and give the artwork more than half of the hero width. On phone, put the action and example links before a close-framed image. Keep one orange primary action and a text link for the offline sample.
- Move from a spacious opening to a compact, ruled process, then let the film still and its actual example output line up across a single splice. The closing action follows without more feature claims.
- Both film registration plates are new code-authored geometric SVGs in `public/landing/`, covered by the [project MIT license](../../LICENSE). They frame the existing original Night Ferry illustration; no stock, third-party or hosted art, no baked-in interface copy, and no image generation or paid usage occurred. Wide and close plates are authored separately at 1200×720. The prior plate source is not removed from Git history.
- The visible sample remains fictional and prewritten. All text, including actual release-kit fixture values, remains in the DOM. The Studio link opens the local project entry; it does not imply live generation. The reduced-motion and unsupported-scroll-timeline versions retain the complete static layout.
- Design inputs: approved Aftercut specs and the checked-in Impeccable, Unslop, Charles Unslop and Scroll Craft guidance. No external tooling or downloadable render engine ran.

## Deferred verification

No new tests, browser render or visual acceptance were run. At the integrated check, verify distinct CTA routes, keyboard menu and Escape focus return, text/controls at phone sizes, backdrop cropping and source fallback, reverse-scroll, reduced motion and the real archived film example. Reconcile the old one-screen landing smoke test before drawing an end-to-end conclusion. This branch does not change Studio or provider readiness.
