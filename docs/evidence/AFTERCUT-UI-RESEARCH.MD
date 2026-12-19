# Aftercut UI research: make the first release easy to finish

## Recommendation

Make the first release feel like one continuous flow: **private brief → write or generate copy → preview and approve**. Keep the landing entry and composer arrow, but when Quick is unavailable, make **Save draft on this device** the visible next action instead of hiding it under **Write manually**. When Quick is available, make the same screen an explicit review of the exact public topic and provider, with a separate note that files stay local. In the editor and Projects, distinguish the existing release record from unsaved copy so people know what they can resume.

## What I found

| Finding | Source and how I know | Change for Aftercut |
| --- | --- | --- |
| Useful work is hidden when generation can't start. At 390px the closed-state review was 352×347px, with three links and two disclosures. Save was only reachable after opening Write manually, which made it 533px high. | **Measured** on Aftercut `/studio` with production-default access; [GOV.UK Check answers](https://design-system.service.gov.uk/patterns/check-answers/) **read in source/example**: editable review before an action-labeled confirmation. | In the unavailable state, show **Quick generation isn’t available here** and a visible 44px **Save draft on this device** action. Keep the named draft and private retention choices in that same sheet. Demote account/setup links; don't add a competing start-screen action. |
| Choosing a reference is not the same as selecting context for a model. | [Descript Underlord prompting](https://help.descript.com/ai-assistant/prompting) **documented**, [Frame.io upload behavior](https://help.frame.io/en/articles/9101026-uploading-your-media) **documented**, [Apple Quick Look](https://support.apple.com/guide/mac-help/preview-a-file-mchlgtd_prev01/mac) **seen in a maker screenshot** ([image](https://ipcdn-web.apple.com/assets/v2/web/68bb4aaf-675f-40db-a388-2b8ed79f23e5)). | Keep the separate dashed attachment panel and compact rows. In the connected review, group **Sent to [provider]** (editable public line, format and language) separately from **Stays on this device** (files and private notes). Keep reference-cue insertion explicit and reviewable. No raw image or text file is implied to be model input. |
| The composer already has a comfortable size and usable targets. At 390/1440px the prompt and file panel share widths of 354/896px. The prompt is 104/107px high; the Generate button is 44×44px. | **Measured** on Aftercut `/studio`, empty and with a synthetic brief. [WAI-ARIA modal guidance](https://www.w3.org/WAI/ARIA/apg/patterns/dialog-modal/) **documented**: focus inside the dialog, Escape, and return focus. | Reuse the current dimensions, neutral focus edge, modal width (`36rem` max with mobile inset), and 44px actions. Preserve opener focus on close. Fix the choice and wording, not the geometry. |
| There are two different saved states. After browser save and navigation, the project record exists but the editor says **Manual draft · Not yet saved**, because release copy is still empty. Projects already gives the concrete cue **Write a title**. | **Seen and measured** on Aftercut's real local draft, its editor, and `/studio/projects`. [YouTube Studio upload](https://support.google.com/youtube/answer/57407?hl=en) **documented**: Details, Checks and Visibility are distinct stages; an unfinished upload is not public. | Reuse the shelf’s action labels in the editor and distinguish **Release saved on this device** from **Copy not saved**. Keep **Preview & review** prominent after copy is present, and preserve separate approval/export. |
| The landing’s **Open Studio** button already routes directly to the brief, at 44px high on phone and desktop. Settings is a separate destination for provider keys. | **Measured** on Aftercut `/` and **observed** on `/settings`; preview and projects links were followed with a synthetic release. | Keep that short entry. Explain provider access where it blocks generation; don't move key setup into the first-run canvas or add another landing CTA. |

## Skip

- Another sidebar or composer redesign, imported dashboards, or decoration that competes with the release title. The tested friction was the next decision, not the chrome.
- Automatic attachment sharing, fake generated samples presented as live, or a single status that conflates browser save, review, approval and export.
- New animation or a second visible primary button on the start screen. Preserve the existing light/dark, keyboard and reduced-motion behavior.

## Couldn't check

The Aftercut observations used the local production build, a synthetic release, and 390/1440px Chromium viewports. I captured the landing, brief, blocked review, and saved editor; no external provider or real credentials were used. The connected-provider result, authenticated account draft import, and third-party signed-in interactions were not exercised. Third-party timing, dimensions and hidden states were not inferred from documentation or screenshots.

**Next step:** prototype only the blocked and connected review states with the same synthetic brief. Compare whether a first-time user can name what leaves the browser and reach a saved draft or a reviewed generation request without help, before changing the editor's chrome.
