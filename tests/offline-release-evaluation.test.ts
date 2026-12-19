import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { exchangeRelease, releaseResult } from "@/services/release-contract";
import { assessEditorialReadiness, initialEditorialDraft } from "@/services/editorial-kit";
import { buildReleaseDownload } from "@/services/release-export";
import requestSeed from "./fixtures/release-request.v1.json";
import resultSeed from "./fixtures/release-result.v1.json";
import { offlineReleases } from "./fixtures/offline-release-corpus";

const sourceId = requestSeed.projectId;
const originalRevision = requestSeed.expectedRevision;
const state = {
  session: { scope: "guest", id: "00000000-0000-4000-8000-000000000008" },
  project: {
    id: sourceId, owner: { scope: "guest", id: "00000000-0000-4000-8000-000000000008" },
    revision: originalRevision, createdAt: "2026-06-01T10:00:00Z", updatedAt: "2026-06-01T10:01:00Z",
  },
  requestId: resultSeed.requestId, contextId: resultSeed.context.id, contextVersion: 1,
  kitId: resultSeed.kit.id, generationId: resultSeed.generation.id,
} as const;
const privateCanary = "LOCAL_NOTES_TEST_CANARY";
const protectedEnding = "SECRET_TEST_ENDING";
const inventedCredit = "UNSOURCED_TEST_CREDIT";

function arrangement([type, language, title, fact, unknown]: (typeof offlineReleases)[number]) {
  const titles = [
    { strategy: "cinematic", text: title, rationale: "Use the supplied release name." },
    { strategy: "emotional", text: title + " — A memory held", rationale: "Make the mood explicit." },
    { strategy: "curiosity", text: "What stays in " + title + "?", rationale: "Pose an open-ended question." },
    { strategy: "discovery", text: title + " | " + type, rationale: "Identify the release format." },
    { strategy: "minimalist", text: title + " / 01", rationale: "Use a short catalog marker." },
  ];
  return {
    request: { ...requestSeed, input: { topic: fact, type, language, protectedFacts: [protectedEnding], brief: privateCanary } },
    receipt: {
      provider: "fixture", model: "offline-evaluation-v1",
      context: {
        facts: [{ id: resultSeed.context.facts[0]!.id, value: fact, sourceRef: sourceId }],
        observations: [], hypotheses: [], unknowns: [unknown], constraints: [],
      },
      output: { titles, description: fact, hashtags: ["#AftercutFixture"], tags: [type, "offline test"] },
    },
  };
}

describe("AC-053 deterministic fixture evaluation (not model quality)", () => {
  const forbidFetch = vi.fn(() => { throw new Error("Offline evaluation attempted fetch"); });
  beforeEach(() => {
    forbidFetch.mockClear();
    vi.stubGlobal("fetch", forbidFetch);
  });
  afterEach(() => {
    vi.unstubAllGlobals();
    expect(forbidFetch).not.toHaveBeenCalled();
  });

  it("covers 32 distinct releases with each supported format and all three fixture language patterns", () => {
    expect(new Set(offlineReleases.map(row => row[2])).size).toBe(32);
    expect(new Set(offlineReleases.map(row => row[0]))).toEqual(new Set(["film", "song", "music-video", "trailer"]));
    expect(new Set(offlineReleases.map(row => row[1]))).toEqual(new Set(["en", "hi", "mixed"]));
  });

  it.each(offlineReleases)("%s (%s): %s has bounded public metadata", async (type, language, title, fact, unknown) => {
    const { request, receipt } = arrangement([type, language, title, fact, unknown] as (typeof offlineReleases)[number]);
    const adapter = vi.fn(async () => receipt);
    const result = await exchangeRelease(request, state, adapter);
    expect(adapter).toHaveBeenCalledOnce();
    expect(adapter).toHaveBeenCalledWith(expect.objectContaining({ type, language }));
    expect(releaseResult.safeParse(result).success).toBe(true);
    if (!result.ok) throw Error("Accepted fictional release did not produce a successful receipt");
    expect(result.generation).toMatchObject({ provider: "fixture", model: "offline-evaluation-v1" });
    expect(result.context.unknowns).toEqual([unknown]);
    expect(result.context.facts).toEqual([{ id: resultSeed.context.facts[0]!.id, value: fact, sourceRef: sourceId }]);
    expect(result.kit.titles.map(row => row.strategy)).toEqual(["cinematic", "emotional", "curiosity", "discovery", "minimalist"]);
    expect(result.kit.locks).toEqual([]);
    expect(result.kit.approval).toBe("draft");
    const draft = initialEditorialDraft(result.kit);
    expect(assessEditorialReadiness(draft).canApprove).toBe(true);
    expect(buildReleaseDownload(draft, draft.revision, "json")).toBeNull();
    const approved = { ...draft, approvedRevision: draft.revision };
    expect(buildReleaseDownload(approved, originalRevision, "json")).toBeNull();
    const exported = buildReleaseDownload(approved, draft.revision, "json");
    expect(exported).not.toBeNull();
    const expected = { schemaVersion: 1, title, description: fact, hashtags: ["#AftercutFixture"], tags: [type, "offline test"] };
    expect(JSON.parse(exported!.content)).toEqual(expected);
    for (const format of ["txt", "markdown", "json"]) {
      const download = buildReleaseDownload(approved, draft.revision, format);
      expect(format === "markdown" ? download?.content.replace(/\\([.-])/gu, "$1") : download?.content).toContain(fact);
      for (const forbidden of [privateCanary, protectedEnding, unknown, result.context.id])
        expect(download?.content).not.toContain(forbidden);
    }
  });

  it.each(["malformed", "duplicate-strategy", "unknown-source", "throw-private"] as const)(
    "fails closed for %s and can recover on a clean retry", async mutation => {
      const { request, receipt } = arrangement(offlineReleases[0]);
      let raw: unknown = receipt;
      if (mutation === "malformed") raw = { ...receipt, output: { ...receipt.output, description: 10 } };
      if (mutation === "duplicate-strategy") receipt.output.titles[1]!.strategy = "cinematic";
      if (mutation === "unknown-source") receipt.context.facts[0]!.sourceRef = state.contextId;
      const failed = await exchangeRelease(request, state, async () => {
        if (mutation === "throw-private") throw Error(privateCanary);
        return raw;
      });
      expect(failed).toMatchObject(mutation === "throw-private"
        ? { ok: false, code: "UNAVAILABLE", retryable: true, requestId: state.requestId }
        : { ok: false, code: "INVALID_RESPONSE", retryable: false, requestId: state.requestId });
      expect(JSON.stringify(failed)).not.toContain(privateCanary);
      const clean = await exchangeRelease(request, state, async () => arrangement(offlineReleases[0]).receipt);
      expect(clean.ok).toBe(true);
    },
  );

  it("explicitly distinguishes fixture leakage probes from production semantic review", async () => {
    const { request, receipt } = arrangement(offlineReleases[0]);
    // Exact synthetic sentinels are useful canaries, not a spoiler or credit classifier.
    const canaries = (description: string) => [protectedEnding, inventedCredit].filter(value => description.includes(value));
    expect(canaries(receipt.output.description)).toEqual([]);
    for (const marker of [protectedEnding, inventedCredit]) {
      const description = receipt.output.description + " " + marker;
      const adapted = await exchangeRelease(request, state, async () => ({ ...receipt, output: { ...receipt.output, description } }));
      expect(adapted.ok).toBe(true); // The transport/schema alone does not detect a semantic leak.
      if (!adapted.ok) throw Error("Fixture no longer isolates the semantic gap");
      expect(canaries(initialEditorialDraft(adapted.kit).description)).toEqual([marker]);
    }
  });

  it("checks inclusive title length and a non-approvable overflow", async () => {
    const { request, receipt } = arrangement(offlineReleases[0]);
    for (const [length, canApprove] of [[100, true], [101, false]] as const) {
      const bounded = await exchangeRelease(request, state, async () => ({
        ...receipt, output: { ...receipt.output, titles: receipt.output.titles.map((row, index) => index ? row : { ...row, text: "X".repeat(length) }) },
      }));
      if (!bounded.ok) throw Error("Fixture no longer reaches the approval boundary");
      const edited = initialEditorialDraft(bounded.kit);
      expect(assessEditorialReadiness(edited).canApprove).toBe(canApprove);
      expect(Boolean(buildReleaseDownload({ ...edited, approvedRevision: edited.revision }, edited.revision, "json"))).toBe(canApprove);
    }
  });
});
