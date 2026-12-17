# Studio workspace source pass

This UI pass makes projects the main working surface rather than another landing page. The app uses the existing Studio appearance tokens and actual routes; the public site, provider gates, project ownership, storage and export rules are unchanged.

## First-party patterns considered

- [Linear project details](https://linear.app/docs/projects#project-details-sidebar): project context is separate from the work. Aftercut keeps compact navigation and contextual labels instead of another oversized introduction.
- [Frame.io panels](https://help.frame.io/en/articles/9101032-panel-overview): browsing and working are not the same panel. Aftercut leaves the project canvas to the editor and keeps necessary destinations in a dedicated rail.
- [Figma file browser](https://help.figma.com/hc/en-us/articles/14381406380183-Guide-to-the-file-browser): actual drafts belong in a project list. Aftercut uses real browser and account destinations without importing Figma’s visual identity or its mobile constraints.

## Implemented in source

- Stable desktop rail with Projects, Account projects, Generation, Settings, Help and sign-in. The narrow layout uses a native disclosure with the same working destinations. Help, Settings and sign-in open separately when appropriate so the current page can stay open. No fictional workspace switcher, invitations, dashboards, or new permissions.
- Scoped canvas and toolbar, one page title, native keyboard links, visible focus, current-page/location state, and existing light/dark tokens. Project rows lead the index. New-draft details show the selected format, language and browser storage instead of a simulated output preview.
- Real account generation remains configured-provider-only. Browser drafts remain locally scoped. The manual-editor and landing changes are coordinated separately.

## Evidence still owed

NOT RUN — browser layout, screen reader, keyboard replay, dark appearance, and screenshots were deferred. The Studio entry specification was updated to reflect the compact navigation and blank-manual-release flow; it is not a runtime result. Before accepting AC-031, check a phone viewport at 320 and 390 pixels, desktop rail, keyboard skip/route order, disclosure open/close, visible focus, both themes, and closed storage/sign-in states with no fake projects.
