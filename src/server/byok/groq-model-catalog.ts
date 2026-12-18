import "server-only";
import { z } from "zod";
import { readBoundedJson } from "./json-body";

const endpoint = "https://api.groq.com/openai/v1/models";
const modelId = /^[A-Za-z0-9][A-Za-z0-9._\/-]{0,127}$/u;
const list = z.object({
  object: z.literal("list"),
  data: z.array(z.object({ object: z.literal("model"), id: z.string().regex(modelId), active: z.boolean() })).max(256),
});
export type GroqCatalogResult = { state: "listed"; ids: readonly string[] } | { state: "unavailable" };
const unavailable = { state: "unavailable" } as const;
export function parseGroqCatalog(value: unknown): GroqCatalogResult {
  const parsed = list.safeParse(value);
  if (!parsed.success) return unavailable;
  const ids = parsed.data.data.filter(model => model.active).map(model => model.id);
  return { state: "listed", ids: [...new Set(ids)].sort() };
}

// Listing is metadata only. No model, billing or generation grant follows from it.
export async function readGroqCatalog(key: string, caller: AbortSignal, transport: typeof fetch = fetch): Promise<GroqCatalogResult> {
  if (caller.aborted || !/^gsk_[A-Za-z0-9_-]{24,190}$/u.test(key)) return unavailable;
  const signal = AbortSignal.any([caller, AbortSignal.timeout(2500)]);
  try {
    const response = await transport(endpoint, {
      method: "GET", cache: "no-store", redirect: "error", signal,
      headers: { Accept: "application/json", Authorization: "Bearer " + key },
    });
    if (!response.ok || response.redirected || signal.aborted) {
      void response.body?.cancel().catch(() => {});
      return unavailable;
    }
    const value = await readBoundedJson(response, 64 * 1024, signal);
    return signal.aborted ? unavailable : parseGroqCatalog(value);
  } catch {
    return unavailable;
  }
}
