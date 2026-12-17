# AC-015 · Fictional release samples

Historical evidence only. The standalone `/demo` fixture and its assets were retired in favor of one labeled preview on the landing page. This document describes the earlier implementation and its unexecuted verification plan, not the current route list or a test report. Its titles, descriptions, hashtags and video tags are authored in the repository. Project switching uses native radio controls; it should not call a provider, use browser project storage or start a generation. It requires the local app to be running; this is not a promise of service-worker caching.

## Artwork and provenance

Both covers are original code-authored SVGs created for this example, distributed under the [repository MIT license](../../LICENSE). No AI provider call, external image, real release, brand mark or third-party media was used.

| Sample | Asset | Dimensions | Direction |
| --- | --- | ---: | --- |
| Night Ferry · fictional short | [night-ferry.svg](https://github.com/ThunderKhan/aftercut/blob/829e68704213731efe0810e80059dbb99f65b20b/public/demo/night-ferry.svg) | 960×640 | Small ivory ferry, warm horizon, reflective dark water |
| Low Signal · fictional EP | [low-signal.svg](https://github.com/ThunderKhan/aftercut/blob/829e68704213731efe0810e80059dbb99f65b20b/public/demo/low-signal.svg) | 960×640 | Olive grooves, coral center, ivory signal trace |

The artwork pairs an expanded 3:2 frame and a single warm accent. Night Ferry uses a small silhouette rather than a screenful of narrative detail; Low Signal uses a static groove and trace instead of a moving feed. The responsive layout preserves the 3:2 frame without cropping and stacks the artwork/metadata on phones. Each local image has descriptive alternative text; the panel retains the fictional brief and metadata if the art fails.

## Deferred combined verification

After the guest workflow prerequisite is integrated, run the repository's checks. In Chromium, open `/demo` with provider and API requests denied; use the keyboard and pointer to switch Night Ferry → Low Signal, expand each title-strategy disclosure, and confirm both kits expose a title, description, hashtags, and a separate video-tag list. Capture desktop and phone frames and a request trace showing no application API or provider calls. Block each local SVG in turn: verify the fallback label and metadata remain readable. Check focus rings, reduced motion and 320px/390px layouts. Open an existing guest project before and after the preview and confirm its revision did not change; follow the separate Studio link only when requested.

**NOT RUN.** New browser, build, integration, artifact capture and live checks are deferred to combined verification. Art selections and crops have not been reviewed in the rendered route.
