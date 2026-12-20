# Studio Brief shader notices

- [Honest UI AI Glow Border](https://www.honestui.com/docs/shaders/ai-glow-border), Connor Love, MIT ([license](licenses/HONEST-UI-MIT.txt)). Aftercut uses the supplied component, not its demo. [OGL 1.0.11](https://github.com/oframe/ogl) is this component's one direct renderer dependency and uses the Unlicense.
- [Pewter Obsidian Grid](https://21st.dev/@dhileepkumargm/components/pewter-obsidian-grid), Dhileep Kumar GM (Juas.dev), MIT ([license](licenses/PEWTER-OBSIDIAN-GRID-MIT.txt)). Since the supplied file credits Paper Shaders, Aftercut retains its [Apache 2.0 text](licenses/PAPER-SHADERS-APACHE-2.0.txt) and [notice](licenses/PAPER-SHADERS-NOTICE.txt). The renderer requests no third-party textures, media, or provider data.

The supplied GLSL and visual defaults are retained. Aftercut controls when the effects render, releases GPU resources, removes the sample UIs, and composites the original opaque Pewter material behind its own fixed grid. Focusing a prompt can preview the exact edge without sending or simulating an AI response.
