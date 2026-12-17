# DESIGN treatment: landing navigation and footer

[08.DESIGN.MD](../../08.DESIGN.MD) sets appearance and [05.UI-UX.MD](../../05.UI-UX.MD) limits the Tempo/Hera reference to composition. The existing header positions, two dropdowns, two-row mobile header and footer link groups stay. Inter, warm neutrals, accessible action and dark-accent focus colors are shared with the landing shell. On desktop the quiet login link gains an underline on hover or focus without an idle border. The solid Open Studio pill inherits the shared shell's contrast-adjusted orange and white-label treatment.

The oversized Aftercut wordmark occupies one full-width row below the three functioning link groups. It is decoration only: the linked home mark and actual footer controls retain accessible names and order. Container-relative type, a viewport fallback, and normal wrapping prevent the decoration from imposing a fixed minimum page width. There is no made-up location badge or link group. No sticky header or mobile hamburger was added: those are design-guide variants, and this change preserves the owner-approved working navigation and focus behavior.

The Gallery's existing media link now calls authored motion an editorial study instead of a film. Its destination, tab behavior, visible text, and focus are unchanged.

Reviewed the 1440px desktop and 375px phone homepage screenshots from the baseline [CI run](https://github.com/ThunderKhan/aftercut/actions/runs/50039533778), f63d150, before this treatment. They confirm the starting navigation geometry and footer columns, not this new palette or scaling. No browser or test command was run for this branch.
