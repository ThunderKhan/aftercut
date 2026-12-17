import { afterEach, expect, it, vi } from "vitest";
import { exchangeLocalRelease } from "@/server/inference";
import { releaseResult } from "@/services/release-contract";
import request from "./fixtures/release-request.v1.json";
import receipt from "./fixtures/release-result.v1.json";

vi.mock("server-only", () => ({}));
afterEach(() => { vi.unstubAllGlobals(); });

const owner = { scope: "guest", id: "00000000-0000-4000-8000-000000000008" } as const;
const state = {
  requestId: receipt.requestId,
  session: owner,
  project: {
    id: request.projectId, owner, revision: request.expectedRevision,
    createdAt: "2026-12-17T10:00:00Z", updatedAt: "2026-12-17T10:01:00Z",
  },
  contextId: receipt.context.id, contextVersion: 1,
  kitId: receipt.kit.id, generationId: receipt.generation.id,
} as const;

it("denies local Quick generation without dispatching or returning fixture content", async () => {
  const fetchSpy = vi.fn();
  vi.stubGlobal("fetch", fetchSpy);

  for (const payload of [
    request,
    { ...request, selection: { provider: "groq", model: "openai/gpt-oss-20b" } },
    { ...request, selection: { provider: "fixture", model: "sample" } },
  ]) {
    const result = await exchangeLocalRelease(payload, state);
    expect(releaseResult.parse(result)).toEqual({
      schemaVersion: 1, ok: false, requestId: state.requestId,
      code: "UNAVAILABLE", message: "Live generation is disabled in local mode.", retryable: false,
    });
    expect(result).not.toHaveProperty("kit");
  }
  expect(fetchSpy).not.toHaveBeenCalled();
});

it("preserves validation, ownership and revision errors without dispatching", async () => {
  const fetchSpy = vi.fn();
  vi.stubGlobal("fetch", fetchSpy);

  const cases = [
    [request, { ...state, session: { ...owner, id: receipt.kit.id } }, "NOT_FOUND"],
    [{ ...request, expectedRevision: receipt.kit.id }, state, "STALE_REVISION"],
    [{ ...request, enableProvider: true }, state, "INVALID_REQUEST"],
  ] as const;
  for (const [payload, host, code] of cases) {
    expect(await exchangeLocalRelease(payload, host)).toMatchObject({
      ok: false, requestId: state.requestId, code, retryable: false,
    });
  }
  expect(fetchSpy).not.toHaveBeenCalled();
});
