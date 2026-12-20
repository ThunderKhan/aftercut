import { expect, it, vi } from "vitest";
import { catalogListsQualifiedModel } from "@/server/byok/model-catalog";
import { reviewedOpenRouterRoute } from "@/services/generation/provider-catalog";
vi.mock("server-only", () => ({}));
const key = "synthetic" + "-catalog-fixture";
const signal = new AbortController().signal;

it("follows Gemini page tokens only on fixed metadata host", async () => {
  const urls: string[] = [];
  const catalog = await catalogListsQualifiedModel({ provider: "google", model: "desired", key }, signal,
    async (input, init) => {
      const url = new URL(String(input));
      urls.push(url.href);
      expect(url.origin).toBe("https://generativelanguage.googleapis.com");
      expect(url.searchParams.has("key")).toBe(false);
      expect(new Headers(init?.headers).get("x-goog-api-key")).toBe(key);
      return Response.json(url.searchParams.has("pageToken")
        ? { models: [{ name: "models/desired", supportedGenerationMethods: ["generateContent"] }] }
        : { models: [], nextPageToken: "abc+=" });
    });
  expect(catalog).toBe(true);
  expect(urls).toHaveLength(2);
});

const { model, endpoint, reportedProvider } = reviewedOpenRouterRoute;
const args = { provider: "openrouter", model, key, endpoint } as const;
const exact = {
  model_id: model, tag: endpoint, provider_name: reportedProvider, status: 0,
  pricing: { prompt: "0", completion: "0", discount: 0 },
  supported_parameters: ["structured_outputs", "response_format", "max_tokens", "reasoning", "include_reasoning"],
};
const exactZdr = { ...exact, safety_retention: false };
const openRouterNamed = "https://openrouter.ai/api/v1/models/" + model + "/endpoints";
const openRouterZdr = "https://openrouter.ai/api/v1/endpoints/zdr";
function fixture(named: unknown, zdr: unknown) {
  const traffic: string[] = [];
  const transport: typeof fetch = async (input, init) => {
    const url = String(input);
    traffic.push(url);
    expect(init?.method).toBe("GET");
    expect(init?.redirect).toBe("error");
    expect(init?.credentials).toBe("omit");
    const authorization = new Headers(init?.headers).get("Authorization");
    if (url === openRouterNamed) {
      expect(authorization).toBe("Bearer " + key);
      return Response.json({ data: { id: model, endpoints: named } });
    }
    expect(url).toBe(openRouterZdr);
    expect(authorization).toBeNull();
    return Response.json({ data: zdr });
  };
  return { traffic, transport };
}

it("only verifies the exact structured Decart route and its exact public non-safety ZDR row", async () => {
  const { traffic, transport } = fixture([exact], [exactZdr]);
  expect(await catalogListsQualifiedModel(args, signal, transport)).toBe(true);
  expect(traffic).toEqual([openRouterNamed, openRouterZdr]);
  const explicitZero = { ...exact, pricing: { prompt: "0.00", completion: "0", request: "0", image: "0" } };
  expect(await catalogListsQualifiedModel(args, signal, fixture([explicitZero], [exactZdr]).transport)).toBe(true);
});

it.each([
  ["paid completion", { prompt: "0", completion: "0.01" }],
  ["paid request", { prompt: "0", completion: "0", request: "0.01" }],
  ["unknown fee", { prompt: "0", completion: "0", custom_fee: "0" }],
  ["numeric request", { prompt: "0", completion: "0", request: 0 }],
  ["unrecognized discount", { prompt: "0", completion: "0", discount: 0.5 }],
  ["missing token price", { prompt: "0", request: "0" }],
])("refuses %s before ZDR lookup", async (_label, pricing) => {
  const { traffic, transport } = fixture([{ ...exact, pricing }], [exactZdr]);
  expect(await catalogListsQualifiedModel(args, signal, transport)).toBe(false);
  expect(traffic).toEqual([openRouterNamed]);
});

it.each([
  ["no row", []],
  ["unconfirmed policy", [exact]],
  ["Safety Retention", [{ ...exactZdr, safety_retention: true }]],
  ["wrong variant", [{ ...exactZdr, tag: "decart/fp4/us" }]],
  ["broader prefix", [exactZdr, { ...exactZdr, tag: "decart/fp4/us" }]],
  ["provider alias", [{ ...exactZdr, provider_name: "Decart US" }]],
  ["inactive", [{ ...exactZdr, status: 1 }]],
  ["absent structured output", [{ ...exactZdr, supported_parameters: ["response_format"] }]],
])("refuses %s in public ZDR metadata", async (_label, rows) => {
  expect(await catalogListsQualifiedModel(args, signal, fixture([exact], rows).transport)).toBe(false);
});

it.each([
  ["slash variant", { ...exact, tag: "decart/fp4/us" }],
  ["raw prefix alias", { ...exact, tag: "decart/fp4-experimental" }],
  ["unknown model alias", { ...exact, model_id: "another/model:free" }],
  ["missing model identity", { ...exact, model_id: undefined }],
])("rejects an ambiguous model-specific %s before public ZDR lookup", async (_label, sibling) => {
  const { traffic, transport } = fixture([exact, sibling], [exactZdr]);
  expect(await catalogListsQualifiedModel(args, signal, transport)).toBe(false);
  expect(traffic).toEqual([openRouterNamed]);
});

it("never contacts a catalog for legacy aliases or broader prefixes", async () => {
  const { traffic, transport } = fixture([exact], [exactZdr]);
  for (const wrong of [
    { ...args, endpoint: "decart" },
    { ...args, endpoint: "decart/fp4/us" },
    { ...args, model: "z-ai/glm-5.3" },
    { ...args, model: "openai/gpt-oss-20b:free" },
  ]) expect(await catalogListsQualifiedModel(wrong, signal, transport)).toBe(false);
  expect(traffic).toEqual([]);
});
