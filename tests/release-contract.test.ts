import { describe, expect, it, vi } from "vitest";
import { exchangeRelease, project, releaseResult } from "@/services/release-contract";
import conflict from "./fixtures/release-conflict.v1.json";
import request from "./fixtures/release-request.v1.json";
import response from "./fixtures/release-result.v1.json";

const state = {
  session: { scope: "guest", id: "00000000-0000-4000-8000-000000000008" },
  project: {
    id: request.projectId,
    owner: { scope: "guest", id: "00000000-0000-4000-8000-000000000008" },
    revision: request.expectedRevision,
    createdAt: "2026-12-17T10:00:00Z",
    updatedAt: "2026-12-17T10:01:00Z",
  },
  requestId: response.requestId,
  contextId: response.context.id,
  contextVersion: 1,
  kitId: response.kit.id,
  generationId: response.generation.id,
} as const;

// Deliberately offline. Neither model output nor provenance represents live inference.
const offline = () => structuredClone({
  provider: "fixture", model: "fictional-release-v1",
  context: {
    facts: response.context.facts, observations: [], hypotheses: [],
    unknowns: ["Release date"], constraints: [],
  },
  output: {
    titles: response.kit.titles, description: "A clockmaker dreams of the sea.",
    hashtags: response.kit.hashtags, tags: response.kit.tags,
  },
});

describe("release exchange v1", () => {
  it("round trips a guest's topic through a fictional release kit", async () => {
    const result = await exchangeRelease(request, state, async (input) => {
      expect(input.topic).toBe(request.input.topic);
      expect(input.language).toBe("en");
      expect(input.mode).toBe("quick");
      expect(input).not.toHaveProperty("owner");
      return offline();
    });
    expect(result).toEqual(response);
    expect(releaseResult.parse(JSON.parse(JSON.stringify(result)))).toEqual(response);
  });
  it("round trips an exact typed conflict before running the adapter", async () => {
    const adapter = vi.fn(async () => offline());
    const result = await exchangeRelease({ ...request, expectedRevision: response.kit.id }, state, adapter);
    expect(result).toEqual(conflict);
    expect(releaseResult.parse(JSON.parse(JSON.stringify(result)))).toEqual(conflict);
    expect(adapter).not.toHaveBeenCalled();
  });

  it.each([
    ["incorrect schema", { ...request, schemaVersion: 2 }],
    ["malformed UUID", { ...request, projectId: "bad" }],
    ["missing topic", { ...request, input: { topic: "  " } }],
    ["forged owner", { ...request, owner: state.session }],
    ["nested forged owner", { ...request, input: { ...request.input, owner: state.session } }],
    ["arbitrary endpoint", { ...request, selection: { provider: "fixture", model: "https://invalid.example" } }],
  ])("rejects %s before the adapter", async (_, body) => {
    const adapter = vi.fn(async () => offline());
    const result = await exchangeRelease(body, state, adapter);
    expect(result).toMatchObject({ ok: false, code: "INVALID_REQUEST", retryable: false, requestId: state.requestId });
    expect(adapter).not.toHaveBeenCalled();
  });

  it.each([
    { ...state, session: { scope: "account", id: state.session.id } },
    { ...state, session: { scope: "guest", id: response.kit.id } },
    { ...state, project: { ...state.project, id: response.kit.id } },
  ] as const)("does not reveal another session's project", async (scope) => {
    const adapter = vi.fn(async () => offline());
    expect(await exchangeRelease(request, scope, adapter)).toMatchObject({ ok: false, code: "NOT_FOUND" });
    expect(adapter).not.toHaveBeenCalled();
  });

  it("requires UTC timestamps and a valid persisted project", async () => {
    const adapter = vi.fn(async () => offline());
    const invalidProject = { ...state.project, updatedAt: "2026-12-17T10:01:00+05:30" };
    expect(await exchangeRelease(request, { ...state, project: invalidProject }, adapter)).toMatchObject({ ok: false });
    expect(adapter).not.toHaveBeenCalled();
  });
  it("reads the original v1 fixture without optional telemetry or edits", () => {
    expect(releaseResult.parse(response)).toEqual(response);
    const usage = { inputTokens: 11, outputTokens: 22 };
    const extended = { ...response, generation: { ...response.generation, usage, latencyMs: 10 } };
    expect(releaseResult.parse(extended)).toEqual(extended);
    expect(project.parse({ ...state.project, schemaVersion: 1, ...request.input }).language).toBe("en");
  });

  it.each([
    ["duplicated strategy", (r: ReturnType<typeof offline>) => { r.output.titles[0]!.strategy = "emotional"; }],
    ["duplicate title", (r: ReturnType<typeof offline>) => { r.output.titles[1]!.text = r.output.titles[0]!.text.toUpperCase(); }],
    ["missing title", (r: ReturnType<typeof offline>) => { r.output.titles.pop(); }],
    ["empty rationale", (r: ReturnType<typeof offline>) => { r.output.titles[0]!.rationale = " "; }],
    ["unknown source", (r: ReturnType<typeof offline>) => { r.context.facts[0]!.sourceRef = state.requestId; }],
    ["reused fact ID", (r: ReturnType<typeof offline>) => { r.context.facts.push(r.context.facts[0]!); }],
    ["bad hashtag", (r: ReturnType<typeof offline>) => { r.output.hashtags = ["#two words"]; }],
    ["hashtags in tags", (r: ReturnType<typeof offline>) => { r.output.tags = ["#demo"]; }],
    ["supplied approval", (r: ReturnType<typeof offline>) => { Object.assign(r.output, { approval: "approved" }); }],
    ["supplied provenance", (r: ReturnType<typeof offline>) => { Object.assign(r.output, { provider: "untrusted" }); }],
  ])("rejects malformed adapter output: %s", async (_, mutate) => {
    const receipt = offline();
    mutate(receipt);
    expect(await exchangeRelease(request, state, async () => receipt)).toMatchObject({
      ok: false, code: "INVALID_RESPONSE", requestId: response.requestId, retryable: false,
    });
  });

  it("rejects inconsistent or incompatible data when reopening a kit", () => {
    const { kit, generation } = response;
    for (const invalid of [
      { ...response, schemaVersion: 2 },
      { ...response, kit: { ...kit, selectedTitle: "unknown" } },
      { ...response, kit: { ...kit, contextVersion: 2 } },
      { ...response, generation: { ...generation, projectId: kit.id } },
      { ...response, generation: { ...generation, inputRevision: kit.id } },
    ]) expect(releaseResult.safeParse(invalid).success).toBe(false);
  });

  it("uses only trusted source IDs and preserves plaintext without interpreting markup", async () => {
    const source = "00000000-0000-4000-8000-000000000009";
    const receipt = offline();
    receipt.context.facts[0]!.sourceRef = source;
    receipt.output.description = "<b>sample</b>\nSecond paragraph";
    const result = await exchangeRelease(
      request, { ...state, project: { ...state.project, sourceIds: [source] } }, async () => receipt,
    );
    if (!result.ok) throw Error("Valid source rejected");
    expect(result.kit.descriptionDoc.content).toEqual([
      { type: "paragraph", content: [{ type: "text", text: "<b>sample</b>" }] },
      { type: "paragraph", content: [{ type: "text", text: "Second paragraph" }] },
    ]);
  });

  it("uses actual adapter provenance, not a client-provided model name", async () => {
    const body = { ...request, selection: { provider: "fixture", model: "preview" } };
    const result = await exchangeRelease(body, state, async () => offline());
    expect(result).toMatchObject({ ok: true, generation: { provider: "fixture", model: "fictional-release-v1" } });
  });

  it("does not expose raw failures or private context", async () => {
    const result = await exchangeRelease(request, state, async () => { throw Error("private fixture text"); });
    expect(result).toMatchObject({ ok: false, code: "UNAVAILABLE", requestId: response.requestId, retryable: true });
    expect(JSON.stringify(result)).not.toContain("private fixture text");
  });
});
