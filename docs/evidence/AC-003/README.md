# AC-003 · Managed text probe

**BLOCKED · 2026-12-17 UTC.** Groq's `openai/gpt-oss-20b` is the first candidate for a fictional Quick kit. Groq documents strict schema support, a direct endpoint and free limits for this ID. The server has no managed key and the organization's plan, remaining quota and data controls are unknown. All providers remain disabled. AC-009 still requires a live result.

## What the providers publish

Checked the linked public pages and API metadata on 2026-12-17 via unauthenticated HTTPS GET. The numbers below describe published limits. Account overrides, availability and successful schema execution remain unverified.

| Provider and text model | Capability and token limits | No-charge allowance | Data terms and constraints |
|---|---|---|---|
| Groq · [openai/gpt-oss-20b](https://console.groq.com/docs/model/openai/gpt-oss-20b) | [Production listing](https://console.groq.com/docs/models), [strict JSON Schema](https://console.groq.com/docs/structured-outputs), 131,072 context, 65,536 max output. | [Free Plan](https://console.groq.com/docs/rate-limits) per organization, 10 requests/minute, 100/day, 8,000 tokens/minute, 200,000/day. Confirm the [billing tier](https://console.groq.com/docs/billing-faqs) before use. The same ID can incur charges on paid plans. | [Services Agreement](https://console.groq.com/docs/legal/services-agreement) (2026-06-22, §§2, 4.2, 5.1) requires age 18+ and bars training without permission or instruction. [Data controls](https://console.groq.com/docs/your-data) describe retained usage metadata, no default inference content retention except reliability or abuse logs up to 30 days (longer if legally required), US storage and optional zero data retention. |
| Google Gemini · [gemini-3.1-flash-lite](https://aistudio.google.com/docs/models/gemini-3.1-flash-lite) | [Stable listing](https://aistudio.google.com/docs/models), structured outputs, 1,048,576 input and 65,536 output. | [Standard free tier](https://aistudio.google.com/docs/pricing) lists free input and output. [Project limits](https://aistudio.google.com/docs/rate-limits) vary. Active requests/minute, input tokens/minute and requests/day require an AI Studio account check. | [Terms](https://aistudio.google.com/docs/terms) (2026-03-23) restrict age, audience and region. Unpaid inputs and outputs may be used for product improvement and human review. No sensitive, personal or confidential material. Clients in the EEA, Switzerland or UK require paid services. |
| OpenRouter · [liquid/lfm-3-1.7b:free](https://openrouter.ai/api/v1/models/liquid/lfm-3-1.7b:free/endpoints) | [v1 catalog](https://openrouter.ai/api/v1/models) and Liquid endpoint advertise `response_format` and `structured_outputs`, 262,144 context, 8,192 max output. [Routing](https://openrouter.ai/docs/guides/features/structured-outputs) needs compatible parameters. | Both price fields returned zero. [Free variant limits](https://openrouter.ai/docs/api_reference/limits) for zero lifetime purchases are 20 requests/minute and 50/day. | Catalog warns of possible retention and use. [OpenRouter controls](https://openrouter.ai/docs/guides/privacy/data-collection) include logging opt-ins and safety/legal exceptions. [Terms §6](https://openrouter.ai/terms) (2026-08-31) distinguish downstream model terms. Liquid's specific retention remains unresolved. |

The public OpenRouter catalog returned 473 entries. Filtering by exact ID returned canonical slug `liquid/lfm-3-1.7b-20261106`. Its endpoints response named one provider, Liquid. To repeat, GET the two linked JSON resources, match `data[].id` to the exact model including `:free`, then compare `data.endpoints[]` pricing, provider name, limits and supported parameters. For Groq, use **Free Plan Limits** on the rate limits page. For Gemini, read **Standard** under **Gemini 3.1 Flash-Lite**.

## One-shot budget and request

These are proposed probe ceilings only. Production limits belong to AC-009.

- ₹0, one request total, one in flight, no retry, repair, paid tier, redirect, tools or fallback. A timeout consumes the attempt.
- [Groq Chat Completions v1](https://console.groq.com/docs/api-reference), fixed POST to `https://api.groq.com/openai/v1/chat/completions`. Quick v1 prompt and `probe_v1` strict schema live in [probe.mjs](probe.mjs). The only input is “Fictional song about a clockmaker who dreams of the sea.”
- Request cap 2,048 UTF-8 bytes, measured offline at 1,115. Output cap 2,048 completion tokens, 65,536 response bytes and 15 seconds. Input is fixed and bounded by bytes. Provider framing and actual token usage are unknown.
- Success requires the exact returned model, one completed choice and a valid JSON kit with all five strategies, distinct titles, rationales, description, hashtags and separate plain tags. This narrow wire check does not validate editorial quality or implement a persisted release contract.

## Reproduction

Run in Node 24.2+ with no dependencies. The first command uses [synthetic responses only](probe.test.mjs). The next two commands must exit 1 without sending a request.

```sh
node --test docs/evidence/AC-003/probe.test.mjs
node docs/evidence/AC-003/probe.mjs
env -i "$(command -v node)" docs/evidence/AC-003/probe.mjs --one-free-probe
```

Offline on Node 24.22.3, three tests passed. The CLI returned `BLOCKED/NO_OPT_IN` and `BLOCKED/NO_KEY`. Tests exercise missing prerequisites, one dispatch under contention, schema errors, truncation, wrong model, oversized body, HTTP 429, transport failure and redaction. No inference request was sent. No observed model ID, kit, usage, latency or remaining quota exists yet.

## Live run only after authorization

1. Confirm eligibility and actual Free organization in the provider console, no billing or automatic upgrade, sufficient unused limits, model access, current strict schema support and acceptable data controls. Record the check time, plan, quota and retention settings without account details. Stop on any uncertainty. An environment flag cannot verify billing.
2. Designate one server runner outside CI. Inject `GROQ_API_KEY` through server secrets. Only after those checks set `AC003_FREE_MODEL=openai/gpt-oss-20b`, `AC003_STRICT_SCHEMA=confirmed`, and `AC003_BUDGET_DIR` to one existing private, persistent absolute directory outside the repository. All invocations must share it. The runner atomically creates an empty `AC-003-spent` directory before sending. It cannot coordinate unrelated filesystems. Never reset or rotate this budget to retry.
3. With explicit approval, run `node docs/evidence/AC-003/probe.mjs --one-free-probe` once. Keep only the redacted JSON summary and tested SHA. It reports timestamp, status, HTTP code, latency, remaining daily requests and minute tokens when available, matched model, usage if supplied and shape counts. Confirm zero spend in billing. A missing or failed observation leaves acceptance blocked. Never paste a key, raw response, prompt log or account screenshot.
