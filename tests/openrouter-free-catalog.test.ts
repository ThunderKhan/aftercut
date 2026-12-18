import { expect, it, vi } from "vitest";
import { discoverOpenRouterFreeCandidates, parseOpenRouterFreeCandidates } from "@/server/byok/openrouter-free-catalog";

vi.mock("server-only", () => ({}));
const sample = {
  id: "synthetic/new-model:free",
  pricing: { prompt: "0", completion: "0.0", request: "0" },
  architecture: { input_modalities: ["text"], output_modalities: ["text"] },
  supported_parameters: ["structured_outputs"],
};

it("learns a new exact candidate and nothing else from a catalog", () => {
  expect(parseOpenRouterFreeCandidates({ data: [
    sample,
    { ...sample, id: "synthetic/paid:free", pricing: { ...sample.pricing, completion: "0.0001" } },
    { ...sample, id: "synthetic/unstructured:free", supported_parameters: ["response_format"] },
    { ...sample, id: "openrouter/free:free" },
    { ...sample, id: "synthetic/floating" },
  ] })).toEqual([sample.id]);
});

it("rejects ambiguous, incomplete and malformed catalog data", () => {
  expect(parseOpenRouterFreeCandidates({ data: [sample, { ...sample, pricing: {} }] })).toEqual([]);
  expect(parseOpenRouterFreeCandidates({ data: [{ ...sample, pricing: { prompt: "0", completion: "0" } }] })).toEqual([]);
  expect(parseOpenRouterFreeCandidates({ data: "not an array" })).toBeNull();
});

it("uses a fixed uncached metadata request and fails closed on stale transport", async () => {
  const key = "synthetic" + "-fixture-only";
  const controller = new AbortController();
  let calls = 0;
  const transport: typeof fetch = async (url, init) => {
    calls++;
    expect(String(url)).toBe("https://openrouter.ai/api/v1/models?output_modalities=text&supported_parameters=structured_outputs");
    expect(init?.cache).toBe("no-store");
    expect(init?.redirect).toBe("error");
    return Response.json({ data: [sample] });
  };
  expect(await discoverOpenRouterFreeCandidates(key, controller.signal, transport)).toEqual([sample.id]);
  controller.abort();
  expect(await discoverOpenRouterFreeCandidates(key, controller.signal, transport)).toBeNull();
  expect(calls).toBe(1);
});
