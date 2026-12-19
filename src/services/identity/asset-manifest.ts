// Runtime paths are a closed, static set. Source URLs are provenance only.
export const identityAssets = {
  "neutral-light": {
    "path": "/ai-identity/neutral-light.svg",
    "width": 24,
    "height": 24,
    "source": "Project-authored generic glyph",
    "usage": "Project MIT license; not a vendor mark",
    "sha256": "6965ce8f730156967e93ead96ec90667357a0b65955be683b25a5b03d3c2a497"
  },
  "neutral-dark": {
    "path": "/ai-identity/neutral-dark.svg",
    "width": 24,
    "height": 24,
    "source": "Project-authored generic glyph",
    "usage": "Project MIT license; not a vendor mark",
    "sha256": "e67bcb823756e1d227b77364c944ab2c762f78bd28538119724883306d6ed704"
  },
  "openrouter-grape": {
    "path": "/ai-identity/openrouter-grape.svg",
    "width": 1024,
    "height": 730,
    "source": "https://openrouter.ai/brand/logos/transparent/glyph/svg/glyph-grape.svg",
    "usage": "OpenRouter brand kit; no stretching, recoloring or remixing",
    "sha256": "5b49593d44e6aa41011be377e182cd89e57473f1948e0dfb128f99a92adfc68d"
  },
  "openrouter-volt": {
    "path": "/ai-identity/openrouter-volt.svg",
    "width": 1024,
    "height": 730,
    "source": "https://openrouter.ai/brand/logos/transparent/glyph/svg/glyph-volt.svg",
    "usage": "OpenRouter brand kit; no stretching, recoloring or remixing",
    "sha256": "0d22462e4f2835a5a5b9000af0a55fc9238e39996100f54706e41ec45b9d1727"
  }
} as const;
export type IdentityAssetId = keyof typeof identityAssets;

// Fixed, hash-pinned vendor originals for the Brief provider headings only.
// Their audited local gradient/clip definitions are not part of SVG upload intake.
export const briefProviderBrandMarks = {
  google: {
    path: "/ai-identity/brief-gemini.svg",
    width: 28,
    height: 28,
    source: "https://www.gstatic.com/lamda/images/gemini_sparkle_v002_d4735304ff6292a690345.svg",
    sha256: "01821494593b81ffd7da0e08287d4735304ff6292a6903453328b9d17cf38799",
  },
  groq: {
    path: "/ai-identity/brief-groq.svg",
    width: 33,
    height: 33,
    source: "https://groq.com/favicon.svg",
    sha256: "62f86752be058119931605a9b068496dc931ccb3d8210614ea373f11fdeef6a1",
  },
} as const;
