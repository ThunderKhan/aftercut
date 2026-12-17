# Provider and model selection in Studio

This change is source-level UI preparation. Rows are exact provider/model pairs with a status supplied by the caller. Listing a model is not evidence of a working key, pricing, free entitlement, or actual generation. Picking a row is an in-memory choice for that request, not a saved preference or authorization. Studio still has to verify the provider, model, key, and applicable limits before a request.

The picker supplies the API provider and the model developer separately. OpenRouter is a router; its mark identifies that router, not the company or infrastructure that executes a particular request.

| Listing | Identity source |
|---|---|
| xAI / Grok, `grok-4.7` | [Grok API model catalogue](https://docs.grok.com/developers/models) |
| Google Gemini, `gemini-3.8-flash` | [Gemini 3.8 Flash](https://aistudio.google.com/docs/models/gemini-3.8-flash) |
| Groq, `openai/gpt-oss-20b` | [Groq GPT-OSS 20B](https://console.groq.com/docs/model/openai/gpt-oss-20b) |
| OpenRouter, `openai/gpt-oss-20b:free` | [Exact OpenRouter model entry](https://openrouter.ai/openai/gpt-oss-20b:free). The suffix is part of the identifier, not a promise of availability. |
| OpenAI, Anthropic, NVIDIA, Custom | Provider names can be identified without adding direct model routes. |

## Marks

Checked December 17, 2026. Use official files only where the use and the exact local SVG are supported. Marks served by Aftercut are same-origin. The picker makes no third-party image requests.

- **OpenRouter:** uses the existing unmodified [Grape and Volt glyphs](https://openrouter.ai/brand/) for light and dark. See the [pinned manifest](../../../src/services/identity/asset-manifest.ts). OpenRouter owns its marks.
- **xAI / Grok:** the current [official guidelines](https://spacexsi.com/legal/brand-guidelines) require use of supplied artwork without alteration. The linked archive is a SpaceX symbol/wordmark kit, not Grok artwork matching this catalogue; the older Grok asset archive was inaccessible. Aftercut uses plain text and a neutral letter mark.
- **Google Gemini:** the [official API branding guidance](https://partnermarketinghub.withgoogle.com/brands/google/use-cases/product-co-branding/#referring-to-google-apis) recommends plain text for references to APIs. No compatibility or sponsorship badge is used.
- **Groq:** its [trademark policy](https://groq.com/trademark-policy) requires a license for UI logos. Groq is a trademark of Groq LLC and its affiliates; Aftercut is not affiliated with or endorsed by Groq LLC.
- **OpenAI:** the [official guidelines](https://openai.com/brand/) restrict logo use to expressly authorized contexts. The direct provider has no enabled adapter in this slice; existing model examples and OpenRouter/Groq rows do not establish UI-logo permission. Use exact names and the neutral mark.
- **Anthropic and NVIDIA:** [Anthropic](https://www.anthropic.com/legal) requires approved materials for its logos; [NVIDIA](https://www.nvidia.com/en-us/about-nvidia/legal-info/logo-brand-usage/) requires express written authorization. Both use names and neutral local letter marks in the picker.
- **Custom:** a supplied display label uses a neutral monogram. The optional local-only mark preview accepts bounded still PNG/JPEG bytes, decodes into an in-memory canvas, and does not save, upload or create an image URL. Custom records stay display-only in the picker. Neither the spelling of a display name nor an image enables a model or supplies an endpoint.

## Deferred verification

Source and publication readback only. No runtime verification, provider calls, page captures or availability checks. When testing is authorized, verify keyboard radio-group behavior, unavailable selections, narrow layout, both themes, the two SVG variants, custom preview rejection and zero third-party image requests. The source does not mark AC-042 or AC-055 accepted.
