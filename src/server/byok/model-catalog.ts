import "server-only";

import { reviewedOpenRouterRoute } from "@/services/generation/provider-catalog";

import { readGroqCatalog } from "./groq-model-catalog";
import { readBoundedJson } from "./json-body";

type Provider = "groq" | "google" | "openrouter";
type CatalogLookup = {
  provider: Provider; model: string; key: string; endpoint?: string;
};

function object(value: unknown): Record<string, unknown> | undefined {
  if (value && typeof value === "object" && !Array.isArray(value)) return value as Record<string, unknown>;
}
function zero(value: unknown) {
  return typeof value === "string" && /^0+(?:\.0+)?(?![\s\S])/u.test(value);
}
function pricedFree(value: unknown) {
  const item = object(value);
  // OpenRouter documents that an omitted per-request price is zero.
  // Only its known non-charge discount metadata may be numeric zero.
  if (!item || !zero(item.prompt) || !zero(item.completion)) return false;
  return Object.entries(item).every(([field, value]) => {
    if (field === "discount") return value === 0 || zero(value);
    return ["prompt", "completion", "request", "image"].includes(field) && zero(value);
  });
}
function includes(value: unknown, entry: string) {
  return Array.isArray(value) && value.includes(entry);
}

const openRouterEndpointUrl = "https://openrouter.ai/api/v1/models/" + reviewedOpenRouterRoute.model + "/endpoints";
const openRouterZdrUrl = "https://openrouter.ai/api/v1/endpoints/zdr";

async function openRouterCatalog(url: string, signal: AbortSignal, transport: typeof fetch, cap: number, key?: string) {
  const response = await transport(url, { method: "GET", cache: "no-store", redirect: "error", credentials: "omit",
    referrerPolicy: "no-referrer", signal, headers: { Accept: "application/json", ...(key ? { Authorization: "Bearer " + key } : {}) } });
  if (!response.ok || response.redirected || signal.aborted) {
    void response.body?.cancel().catch(() => {});
    return undefined;
  }
  return object(await readBoundedJson(response, cap, signal))?.data;
}

function matchesOpenRouterEndpoint(raw: unknown, limit: number, strictZdr: boolean) {
  if (!Array.isArray(raw) || raw.length > limit) return false;
  const endpoint = reviewedOpenRouterRoute;
  // The provider's routing slugs match prefixes. Do not issue an allowance if
  // that prefix can address more than the single qualified variant.
  const matches = raw.map(object).filter(row => row && typeof row.tag === "string" &&
    row.tag.startsWith(endpoint.endpoint) &&
    (!strictZdr || row.model_id === endpoint.model || typeof row.model_id !== "string"));
  const row = matches.length === 1 ? matches[0] : undefined;
  return row?.tag === endpoint.endpoint && row.model_id === endpoint.model &&
    row.provider_name === endpoint.reportedProvider && row.status === 0 && (row.service_tier === null || row.service_tier === undefined) &&
    (strictZdr ? row.safety_retention === false : (row.safety_retention === undefined || row.safety_retention === false)) &&
    pricedFree(row.pricing) && ["structured_outputs", "response_format", "max_tokens", "reasoning", "include_reasoning"]
      .every(parameter => includes(row.supported_parameters, parameter));
}

/** Public metadata only: no key, cost, generated content, or attested guardrail follows from it. */
export async function openRouterHasExactStrictZdrRoute(caller: AbortSignal, transport: typeof fetch = fetch) {
  if (caller.aborted) return false;
  const signal = AbortSignal.any([caller, AbortSignal.timeout(3_000)]);
  try {
    // The current public multi-model catalog has over 1,100 entries.
    const data = await openRouterCatalog(openRouterZdrUrl, signal, transport, 4 * 1024 * 1024);
    return !signal.aborted && matchesOpenRouterEndpoint(data, 2_000, true);
  } catch {
    return false;
  }
}

/** Metadata check only; caller must first bind the owner, credential and exact no-charge grant. */
export async function readGroqOrGeminiModelIds(
  provider: "groq" | "google", key: string, caller: AbortSignal, transport: typeof fetch = fetch,
): Promise<readonly string[] | null> {
  if (caller.aborted || !/^[!-~]{8,256}$/u.test(key)) return null;
  if (provider === "groq") {
    const found = await readGroqCatalog(key, caller, transport);
    return found.state === "listed" ? found.ids : null;
  }
  const signal = AbortSignal.any([caller, AbortSignal.timeout(4000)]);
  const url = new URL("https://generativelanguage.googleapis.com/v1beta/models");
  url.searchParams.set("pageSize", "50");
  const tokens = new Set<string>();
  const ids = new Set<string>();
  const duplicates = new Set<string>();
  try {
    for (let page = 0; page < 8; page++) {
      const response = await transport(url, {
        method: "GET", cache: "no-store", redirect: "error", signal,
        headers: { Accept: "application/json", "x-goog-api-key": key },
      });
      if (!response.ok || response.redirected || signal.aborted) {
        void response.body?.cancel().catch(() => {});
        return null;
      }
      const data = object(await readBoundedJson(response, 1024 * 1024, signal));
      if (!data || !Array.isArray(data.models) || data.models.length > 50 || signal.aborted) return null;
      for (const item of data.models) {
        const row = object(item);
        const name = row?.name;
        if (typeof name !== "string" || !/^models\/[A-Za-z0-9][A-Za-z0-9._-]{0,127}(?![\s\S])/u.test(name)) continue;
        const id = name.slice(7);
        if (ids.has(id)) duplicates.add(id);
        ids.add(id);
        if (!includes(row?.supportedGenerationMethods, "generateContent")) duplicates.add(id);
      }
      const token = data.nextPageToken;
      if (token === undefined) return [...ids].filter(id => !duplicates.has(id));
      if (typeof token !== "string" || !token.length || token.length > 2048 || tokens.has(token)) return null;
      tokens.add(token);
      url.searchParams.set("pageToken", token);
    }
    return null;
  } catch {
    return null;
  }
}

export async function catalogListsQualifiedModel(
  { provider, model, key, endpoint }: CatalogLookup,
  caller: AbortSignal,
  transport: typeof fetch = fetch,
): Promise<boolean> {
  if (caller.aborted || !/^[!-~]{8,256}$/u.test(key)) return false;
  if (provider !== "openrouter") return (await readGroqOrGeminiModelIds(provider, key, caller, transport))?.includes(model) ?? false;
  if (model !== reviewedOpenRouterRoute.model || endpoint !== reviewedOpenRouterRoute.endpoint) return false;
  const signal = AbortSignal.any([caller, AbortSignal.timeout(4_000)]);
  try {
    const data = object(await openRouterCatalog(openRouterEndpointUrl, signal, transport, 1024 * 1024, key));
    return !signal.aborted && data?.id === model && matchesOpenRouterEndpoint(data.endpoints, 128, false) &&
      await openRouterHasExactStrictZdrRoute(signal, transport);
  } catch {
    return false;
  }
}
