# Landing guest preview: focus and fallback

Base: `4e7acf24ce10510b24544809bdc8edc3e1ccfd87`. Independent source slice from the landing review. The [previous landing evidence](README.md) still governs its truthful first-party composition; no imagery, link, provider action or second sample was added.

- The native disclosure exposes one static set of prepared copy before hydration and with JavaScript off. No form control or browser submission is rendered until the client editor mounts. The same fictional values seed the one editor.
- Only a valid, explicit **Review sample copy** action mounts the result and hands focus to its **Sample review** heading. **Back to editing** returns focus to Title and retains both values. Changes clear the old review; Reset restores the prepared copy. The result has visible no-save copy instead of a second live success announcement.
- The workflow sequence now retains real ordered-list markers. Each item has an inner layout grid; list semantics and order are native, without an ARIA replacement.
- Edits do not leave this browser tab. The sample makes no provider, import, publish, project, download or storage request. It does not simulate account output.

Deferred verification: open the disclosure with JavaScript disabled; inspect the title, description and both tag types and confirm there is no authoring/submit control. In a normal phone and desktop session, open by keyboard, edit and Review, check focus and result text, then return to editing and confirm both values. Check repeated Review, Reset, required/whitespace input, screen-reader order, visible decimal markers and reduced motion. No runtime or browser tests, live calls or deployments were performed for this source slice.
