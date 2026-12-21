import { expect, test, vi } from "vitest";
import { callPreparedProviderOnce, preparePersonalAttempt } from "@/server/byok/provider-adapters";
import { namedModels } from "@/services/generation/provider-catalog";

vi.mock("server-only", () => ({}));

const input = { topic: "A fictional film.", language: "en" } as const;
const key = "synthetic-personal-fixture-only";

test("personal adapters bind the exact saved key and consume an attempt only once", async () => {
  const transport = vi.fn(async () => new Response(null, { status: 403 }));
  vi.stubGlobal("fetch", transport);
  try {
    for (const pair of [
      { provider: "groq", model: namedModels.groq.id },
      { provider: "google", model: namedModels.google.id },
      { provider: "openrouter", model: namedModels.openrouter.id },
    ] as const) {
      const attempt = preparePersonalAttempt(pair, input, key);
      expect(attempt).toBeTruthy();
      const signal = new AbortController().signal;
      await callPreparedProviderOnce(attempt!, key + "-different", signal, () => true);
      await callPreparedProviderOnce(attempt!, key, signal, () => true);
    }
    expect(transport).not.toHaveBeenCalled();
    expect(preparePersonalAttempt({ provider: "xai", model: namedModels.xai.id }, input, key)).toBeNull();
  } finally {
    vi.unstubAllGlobals();
  }
});
