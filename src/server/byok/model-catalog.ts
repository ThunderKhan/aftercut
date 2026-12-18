import "server-only";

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
  return !!item && zero(item.prompt) && zero(item.completion) && zero(item.request) && Object.values(item).every(zero);
}
function includes(value: unknown, entry: string) {
  return Array.isArray(value) && value.includes(entry);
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
  const signal = AbortSignal.any([caller, AbortSignal.timeout(4000)]);
  const headers = { Accept: "application/json", Authorization: "Bearer " + key };
  async function read(url: URL) {
    const response = await transport(url, { method: "GET", cache: "no-store", redirect: "error", headers, signal });
    if (!response.ok || response.redirected || signal.aborted) {
      void response.body?.cancel().catch(() => {});
      return undefined;
    }
    return object(await readBoundedJson(response, 1024 * 1024, signal));
  }
  try {
    if (!endpoint || !/^[a-z0-9_.-]+\/[a-z0-9_.-]+:free(?![\s\S])/u.test(model)) return false;
    const url = new URL("https://openrouter.ai/api/v1/models/" + model + "/endpoints");
    const data = object((await read(url))?.data);
    if (!data || data.id !== model || !Array.isArray(data.endpoints) || data.endpoints.length > 128 || signal.aborted) return false;
    const rows = data.endpoints.map(object).filter(row => row?.tag === endpoint);
    const row = rows[0];
    return rows.length === 1 && !!row && row.model_id === model && pricedFree(row.pricing) &&
      includes(row.supported_parameters, "structured_outputs");
  } catch {
    return false;
  }
}
