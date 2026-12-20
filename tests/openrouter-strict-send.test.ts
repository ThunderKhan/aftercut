import { createHash } from "node:crypto";
import { afterEach, expect, it, vi } from "vitest";

import { callPreparedProviderOnce, prepareProviderAttempt } from "@/server/byok/provider-adapters";
import { qualification } from "@/server/byok/provider-policy";
import { reviewedOpenRouterRoute } from "@/services/generation/provider-catalog";
import fixture from "./fixtures/release-result.v1.json";

vi.mock("server-only", () => ({}));
afterEach(() => vi.unstubAllGlobals());

const key = "sk-or-aftercut-synthetic-only";
const { model, endpoint, reportedProvider } = reviewedOpenRouterRoute;
const selection = { provider: "openrouter", model } as const;
const publicInput = { topic: "A fictional clockmaker dreams of the sea.", language: "en" } as const;
const zdrURL = "https://openrouter.ai/api/v1/endpoints/zdr";
const sendURL = "https://openrouter.ai/api/v1/chat/completions";
const row = {
  model_id: model, tag: endpoint, provider_name: reportedProvider, status: 0, safety_retention: false,
  pricing: { prompt: "0", completion: "0", discount: 0 },
  supported_parameters: ["structured_outputs", "response_format", "max_tokens", "reasoning", "include_reasoning"],
};
const { titles, hashtags, tags } = fixture.kit;
const description = "A clockmaker dreams of the sea.";
const receipt = {
  model, provider: reportedProvider,
  choices: [{ finish_reason: "stop", message: { role: "assistant", content: JSON.stringify({ titles, description, hashtags, tags }) } }],
  usage: { prompt_tokens: 100, completion_tokens: 200, total_tokens: 300, cost: 0, is_byok: false,
    cost_details: { upstream_inference_cost: 0 } },
};

function policy() {
  return qualification.parse({
    selection, costPolicy: "verified-no-charge", expiresAt: new Date(Date.now() + 60_000).toISOString(),
    keyFingerprint: createHash("sha256").update(key).digest("hex"),
    maxProviderBytes: 4_000, maxPromptTokens: 4_096, maxCompletionTokens: 700, maxCombinedTokens: 4_796,
    maxResponseBytes: 8_000, deadlineMs: 4_000,
    openRouter: { sharedFreeRoutingOnly: true, strictZdrOnly: true, endpoint, reportedProvider },
  });
}

function mockNetwork(zdr: unknown, result: unknown = receipt) {
  const transport = vi.fn<typeof fetch>(async (input, init) => {
    const url = String(input);
    const headers = new Headers(init?.headers);
    if (url === zdrURL) {
      expect(init?.method).toBe("GET");
      expect(init?.body).toBeUndefined();
      expect(headers.get("Authorization")).toBeNull();
      return Response.json({ data: zdr });
    }
    expect(url).toBe(sendURL);
    expect(headers.get("Authorization")).toBe("Bearer " + key);
    expect(init?.method).toBe("POST");
    expect(init?.redirect).toBe("error");
    const body = JSON.parse(String(init?.body));
    expect(body).toMatchObject({
      model, stream: false, max_tokens: 700, reasoning: { effort: "low", exclude: true }, plugins: [],
      response_format: { type: "json_schema", json_schema: { strict: true } },
      provider: { only: [endpoint], allow_fallbacks: false, require_parameters: true,
        max_price: { prompt: 0, completion: 0, request: 0, image: 0 }, data_collection: "deny", zdr: true },
    });
    expect(body).not.toHaveProperty("models");
    expect(body).not.toHaveProperty("tools");
    expect(body.provider).not.toHaveProperty("order");
    expect(body.messages.at(-1)).toEqual({ role: "user", content: JSON.stringify({ topic: publicInput.topic, type: "unspecified", language: publicInput.language }) });
    const response = Response.json(result);
    Object.defineProperty(response, "url", { value: url });
    return response;
  });
  vi.stubGlobal("fetch", transport);
  return transport;
}

it("requires strict ZDR-only account attestation and the exact shared Decart variant", () => {
  const reviewed = policy();
  const shared = reviewed.openRouter!;
  for (const draft of [
    { ...reviewed, openRouter: { ...shared, strictZdrOnly: false } },
    { ...reviewed, openRouter: { ...shared, strictZdrOnly: undefined } },
    { ...reviewed, openRouter: { ...shared, endpoint: "decart" } },
    { ...reviewed, openRouter: { ...shared, reportedProvider: "Decart US" } },
    { ...reviewed, selection: { ...selection, model: "openai/gpt-oss-20b:free" } },
  ]) expect(qualification.safeParse(draft).success).toBe(false);
});

it("allows one explicit pinned send after fresh strict metadata and authorization, never a replay", async () => {
  const transport = mockNetwork([row]);
  const token = prepareProviderAttempt(selection, publicInput, policy());
  expect(token).not.toBeNull();
  const current = vi.fn(() => true);
  const signal = new AbortController().signal;
  expect(await callPreparedProviderOnce(token!, key, signal, current)).toMatchObject({ state: "valid", adapter: selection });
  expect(current).toHaveBeenCalledTimes(2);
  expect(transport.mock.calls.map(([url]) => String(url))).toEqual([zdrURL, sendURL]);
  expect(await callPreparedProviderOnce(token!, key, signal, current)).toEqual({ state: "unavailable", reason: "permission" });
  expect(transport).toHaveBeenCalledTimes(2);
});

it("sends no payload if Safety Retention changed or the session permit is withdrawn during preflight", async () => {
  const signal = new AbortController().signal;
  const unsafe = mockNetwork([{ ...row, safety_retention: true }]);
  const first = prepareProviderAttempt(selection, publicInput, policy())!;
  expect(await callPreparedProviderOnce(first, key, signal, () => true)).toEqual({ state: "unavailable", reason: "permission" });
  expect(unsafe.mock.calls.map(([url]) => String(url))).toEqual([zdrURL]);
  const publicOnly = mockNetwork([row]);
  const withdrawn = vi.fn().mockReturnValueOnce(true).mockReturnValueOnce(false);
  const second = prepareProviderAttempt(selection, publicInput, policy())!;
  expect(await callPreparedProviderOnce(second, key, signal, withdrawn)).toEqual({ state: "unavailable", reason: "permission" });
  expect(publicOnly.mock.calls.map(([url]) => String(url))).toEqual([zdrURL]);
});

it.each([
  ["paid receipt", { ...receipt, usage: { ...receipt.usage, cost: 0.01 } }],
  ["private BYOK receipt", { ...receipt, usage: { ...receipt.usage, is_byok: true } }],
  ["other provider", { ...receipt, provider: "Decart US" }],
  ["model alias", { ...receipt, model: "z-ai/glm-5.3" }],
  ["unknown upstream cost", { ...receipt, usage: { ...receipt.usage, cost_details: { deferred_cost: 0.01 } } }],
])("rejects %s without retries or fallbacks", async (_label, response) => {
  const transport = mockNetwork([row], response);
  const token = prepareProviderAttempt(selection, publicInput, policy())!;
  expect(await callPreparedProviderOnce(token, key, new AbortController().signal, () => true)).toEqual({ state: "invalid" });
  expect(transport.mock.calls.map(([url]) => String(url))).toEqual([zdrURL, sendURL]);
});
