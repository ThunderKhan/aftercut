# AC-027 local editor integration

Based on the isolated Passport `fbef7b858b152530a18aa6b3c97fb0a880c08853` and validator `b18d6415f711c15e79bbd9bcf2dd1a9bc65a133f` source pins. No ticket acceptance.

- Field-local findings point to the selected public title, description, hashtags, or YouTube tags. Visible severity distinguishes a blocking edit from an advisory or unverified interpretation. Unicode ambiguity is not a refusal, and editor max lengths are defensive storage caps rather than implicit platform counting.
- Approval still uses the service's validated projection and persisted revision contract. An outdated saved revision or approval invalid under current local rules does not produce an exportable Passport. Warning-only findings do not silently modify any public field or enter copied/downloaded content.
- No provider compatibility, spoiler check, evidence claim, publishing, private metadata payload, or complete AC-025/026 checked-state workflow is implemented here. The current source touches no DB, network, deployment, CI, provider, test, or landing component.
- Next verification: keyboard focus and full findings at mobile widths, exact Unicode boundaries, advisory-versus-blocking approval behavior, stale revision replay, and equivalent Passport/copy/TXT/Markdown output. Type/diff inspection only; no build, browser, test suite, hosted or provider run.
