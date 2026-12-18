import "server-only";

import { readBoundedJson } from "./json-body";

const fixedCatalog = "https://openrouter.ai/api/v1/models?output_modalities=text&supported_parameters=structured_outputs";
const idPattern = /^[a-z0-9][a-z0-9_.-]*\/[a-z0-9][a-z0-9_.-]*:free(?![\s\S])/u;
const zero = (v: unknown) => typeof v === "string" && /^0+(?:\.0+)?(?![\s\S])/u.test(v);
function obj(v: unknown): Record<string, unknown> | undefined {
  if (v !== null && typeof v === "object" && !Array.isArray(v)) return v as Record<string, unknown>;
}
const has = (rows: unknown, value: string) => Array.isArray(rows) && rows.includes(value);

/** Discovery only. Never establishes endpoint pricing, availability, or account permission. */
export function parseOpenRouterFreeCandidates(input: unknown): string[] | null {
  const rows = obj(input)?.data;
  if (!Array.isArray(rows) || rows.length > 2000) return null;
  const seen = new Set<string>();
  const candidates = new Set<string>();
  for (const value of rows) {
    const row = obj(value);
    if (!row) continue;
    const id = row.id;
    if (typeof id !== "string" || id.length > 160 || !idPattern.test(id) || id.startsWith("openrouter/")) continue;
    if (seen.has(id)) {
      candidates.delete(id);
      continue;
    }
    seen.add(id);
    const price = obj(row.pricing);
    const modality = obj(row.architecture);
    if (!price || !zero(price.prompt) || !zero(price.completion) || !zero(price.request) ||
      !Object.values(price).every(zero) || !has(modality?.input_modalities, "text") ||
      !has(modality?.output_modalities, "text") || !has(row.supported_parameters, "structured_outputs")) continue;
    candidates.add(id);
  }
  return [...candidates].sort().slice(0, 32);
}

export async function discoverOpenRouterFreeCandidates(
  key: string,
  request: AbortSignal,
  transport: typeof fetch = fetch,
): Promise<string[] | null> {
  if (request.aborted || !/^[!-~]{8,256}$/u.test(key)) return null;
  const signal = AbortSignal.any([request, AbortSignal.timeout(4000)]);
  try {
    const response = await transport(fixedCatalog, {
      headers: { Accept: "application/json", Authorization: "Bearer " + key },
      method: "GET", cache: "no-store", redirect: "error", signal,
    });
    if (!response.ok || response.redirected || signal.aborted) {
      void response.body?.cancel().catch(() => {});
      return null;
    }
    const result = await readBoundedJson(response, 2 * 1024 * 1024, signal);
    return signal.aborted ? null : parseOpenRouterFreeCandidates(result);
  } catch {
    return null;
  }
}
