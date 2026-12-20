import { NextRequest } from "next/server";
import { afterEach, beforeEach, expect, test, vi } from "vitest";

import { GET, POST } from "@/app/api/generate/route";
import { byokModel, byokProvider } from "@/services/generation/byok-quick";
import fixture from "./fixtures/release-result.v1.json";

const boundaries = vi.hoisted(() => ({
  host: vi.fn(), origin: vi.fn(), owner: vi.fn(), profile: vi.fn(),
  budgetAvailable: vi.fn(), reserve: vi.fn(), qualified: vi.fn(), prepare: vi.fn(), dispatch: vi.fn(),
  vaultRead: vi.fn(), vaultSave: vi.fn(), vaultRemove: vi.fn(), vaultList: vi.fn(), fetch: vi.fn(),
}));

vi.mock("server-only", () => ({}));
vi.mock("@/server/auth/config", () => ({ getPreviewAuth: boundaries.host }));
vi.mock("@/server/auth/verified-owner", () => ({ sameOwnerOrigin: boundaries.origin, verifyPermanentOwner: boundaries.owner }));
vi.mock("@/server/byok/profile", () => ({
  getByokProfile: boundaries.profile, byokBudgetAvailable: boundaries.budgetAvailable,
  reserveByokAttempt: boundaries.reserve, matchesByokKey: boundaries.qualified,
}));
vi.mock("@/server/byok/provider-adapters", () => ({
  prepareProviderAttempt: boundaries.prepare, callPreparedProviderOnce: boundaries.dispatch,
}));
vi.mock("@/server/credentials/vault", () => ({
  readOwnedCredential: boundaries.vaultRead, saveOwnedCredential: boundaries.vaultSave,
  removeOwnedCredential: boundaries.vaultRemove, listOwnedCredentials: boundaries.vaultList,
}));

const here = "http://localhost:3002/api/generate";
const accountId = "00000000-0000-4000-8000-000000000010";
const synthetic = ["gsk", "x".repeat(32)].join("_"); // Local shape-only fixture, never an issued key.
const revision = "c".repeat(64);
const selection = { provider: byokProvider, model: byokModel };
const input = { topic: "Public fixture about a fictional dockside clock", type: "film", language: "en" };
const reviewed = { schemaVersion: 2, profileRevision: revision, consent: true, input, selection,
  credential: { source: "once", key: synthetic } };
const prepared = Object.freeze({ fixture: "authorized single dispatch" });
const grant = { selection, deadlineMs: 2_000 };

function submit(body: unknown = reviewed) {
  return POST(new NextRequest(here, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }));
}

beforeEach(() => {
  vi.resetAllMocks();
  vi.stubGlobal("fetch", boundaries.fetch.mockRejectedValue(new Error("Unexpected outbound call")));
  boundaries.host.mockReturnValue({ fixture: "local preview" });
  boundaries.origin.mockReturnValue(true);
  boundaries.owner.mockResolvedValue({ ownerId: accountId, apply: (response: Response) => response });
  boundaries.profile.mockResolvedValue({ ownerId: accountId, revision, grants: [grant], expiresAt: new Date(Date.now() + 60_000).toISOString() });
  boundaries.budgetAvailable.mockResolvedValue(true);
  boundaries.reserve.mockResolvedValue(true);
  boundaries.qualified.mockImplementation((candidate, value) => candidate === grant && value === synthetic);
  boundaries.prepare.mockReturnValue(prepared);
  boundaries.dispatch.mockResolvedValue({ state: "valid", adapter: {
    ...selection,
    context: { facts: [], observations: [], hypotheses: [], unknowns: ["Release date"], constraints: [] },
    output: { titles: fixture.kit.titles, description: "A fictional dockside clock ticks.",
      hashtags: fixture.kit.hashtags, tags: fixture.kit.tags },
  } });
});

afterEach(() => {
  try {
    expect(boundaries.fetch).not.toHaveBeenCalled();
    expect(boundaries.vaultRead).not.toHaveBeenCalled();
    expect(boundaries.vaultSave).not.toHaveBeenCalled();
    expect(boundaries.vaultRemove).not.toHaveBeenCalled();
    expect(boundaries.vaultList).not.toHaveBeenCalled();
  } finally { vi.unstubAllGlobals(); }
});

test("mock verified account one-time send uses the exact granted route once and returns no key", async () => {
  const response = await submit();
  expect(response.status).toBe(200);
  expect(response.headers.get("Cache-Control")).toContain("no-store");
  const body = await response.text();
  expect(body).not.toContain(synthetic);
  expect(JSON.parse(body)).toMatchObject({ ok: true, generation: { ...selection, mode: "quick" } });
  expect(boundaries.owner.mock.calls[0]?.[2]).toBe(accountId);
  expect(boundaries.prepare).toHaveBeenCalledExactlyOnceWith(selection, input, grant);
  expect(boundaries.reserve).toHaveBeenCalledTimes(1);
  expect(boundaries.dispatch).toHaveBeenCalledExactlyOnceWith(prepared, synthetic, expect.any(AbortSignal), expect.any(Function));
});

test.each([
  { label: "declined consent", body: { ...reviewed, consent: false }, status: 400 },
  { label: "stale preview revision", body: { ...reviewed, profileRevision: "d".repeat(64) }, status: 409 },
  { label: "different account or no verified session", body: reviewed, status: 403 },
])("rejects $label without consuming allowance or dispatching", async ({ body, status }) => {
  if (status === 403) boundaries.owner.mockResolvedValue(null);
  const response = await submit(body);
  expect(response.status).toBe(status);
  const outcome = await response.text();
  expect(outcome).not.toContain(synthetic);
  expect(outcome).not.toContain(input.topic);
  expect(boundaries.reserve).not.toHaveBeenCalled();
  expect(boundaries.dispatch).not.toHaveBeenCalled();
});

test("a previously exhausted allowance can neither be reserved nor dispatched by the route", async () => {
  boundaries.budgetAvailable.mockResolvedValue(false);
  const status = await GET(new NextRequest(here));
  expect(await status.json()).toEqual({ schemaVersion: 2, state: "spent" });
  expect(boundaries.reserve).not.toHaveBeenCalled();
  // If the last unit was consumed after review, the atomic reserve rejects.
  boundaries.reserve.mockResolvedValue(false);
  const response = await submit();
  expect(response.status).toBe(429);
  expect(await response.json()).toMatchObject({ ok: false, retryable: false });
  expect(boundaries.reserve).toHaveBeenCalledTimes(1);
  expect(boundaries.dispatch).not.toHaveBeenCalled();
});

test("returns a curated failure without echoing one-time input, retrying, or falling back", async () => {
  boundaries.dispatch.mockResolvedValue({ state: "unavailable", reason: "permission", privateDiagnostic: input.topic + synthetic });
  const response = await submit();
  expect(response.status).toBe(502);
  const body = await response.text();
  expect(body).not.toContain(synthetic);
  expect(body).not.toContain(input.topic);
  expect(JSON.parse(body)).toMatchObject({ ok: false, retryable: false, message: expect.stringContaining("No automatic retry") });
  expect(boundaries.reserve).toHaveBeenCalledTimes(1);
  expect(boundaries.dispatch).toHaveBeenCalledTimes(1);
});
