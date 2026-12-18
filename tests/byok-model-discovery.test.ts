import { expect, it, vi } from "vitest";
import { catalogListsQualifiedModel } from "@/server/byok/model-catalog";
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

it("requires exact OpenRouter free model, route, structured capability and zero prices", async () => {
  const model = "test/kit:free";
  const args = { provider: "openrouter", model, key, endpoint: "qualified" } as const;
  const item = { tag: "qualified", model_id: model, pricing: { prompt: "0", completion: "0", request: "0" },
    supported_parameters: ["structured_outputs"] };
  const fetchWith = (value: unknown): typeof fetch => async (input, init) => {
    expect(String(input)).toBe("https://openrouter.ai/api/v1/models/test/kit:free/endpoints");
    expect(init?.redirect).toBe("error");
    return Response.json({ data: { id: model, endpoints: [value] } });
  };
  expect(await catalogListsQualifiedModel(args, signal, fetchWith(item))).toBe(true);
  expect(await catalogListsQualifiedModel(args, signal, fetchWith({ ...item, pricing: { prompt: "0", completion: "0.01" } }))).toBe(false);
  expect(await catalogListsQualifiedModel({ ...args, endpoint: "unknown" }, signal, fetchWith(item))).toBe(false);
});
