import { NextRequest } from "next/server";
import { afterEach, beforeEach, expect, test, vi } from "vitest";

import { GET, POST } from "@/app/api/import/route";
import { guestImportReply } from "@/services/guest-import-transport";

const mocked = vi.hoisted(() => ({ access: vi.fn(), bearer: vi.fn() }));
vi.mock("server-only", () => ({}));
vi.mock("@/server/auth/verified-owner", () => ({ requestOwnerDataBearer: mocked.bearer }));
vi.mock("@/server/projects/access", async load => ({
  ...await load<typeof import("@/server/projects/access")>(), getProjectAccess: mocked.access,
}));

const browserUrl = "http://localhost:3002/api/import";
const storageOrigin = "https://copy-storage.invalid";
const storagePath = "/rest/v1/aftercut_projects";
const ownerId = "00000000-0000-4000-8000-000000000030";
const sourceId = "00000000-0000-4000-8000-000000000031";
const sourceRevision = "00000000-0000-4000-8000-000000000032";
const cloudId = "00000000-0000-4000-8000-000000000033";
const cloudRevision = "00000000-0000-4000-8000-000000000034";
const time = "2026-12-19T12:30:00.000Z";
const draft = { topic: "A fictional short film", type: "film", language: "en" } as const;

const calls: { method: string; url: URL; headers: Headers; body?: Record<string, unknown> }[] = [];
let row: Record<string, unknown> | null;
let interrupted: boolean;
const unexpectedNetwork = vi.fn<(url: string) => never>(() => { throw new Error("Unexpected fixture network request"); });

function owner(authSessionId = "test-session-a") {
  return { ownerId, supabaseUrl: storageOrigin, authSessionId, apply: (response: Response) => response };
}

function allow(authSessionId?: string) {
  mocked.access.mockResolvedValue({ state: "allowed", owner: owner(authSessionId), importAvailable: true,
    config: { supabaseUrl: storageOrigin, key: "fixture-public-header" } });
}

async function readiness() {
  const response = await GET(new NextRequest(browserUrl));
  expect(response.status).toBe(200);
  const payload = await response.json() as { accountStamp: string; available: boolean };
  expect(payload.available).toBe(true);
  return payload.accountStamp;
}

function copy(accountStamp: string, revision = sourceRevision) {
  return POST(new NextRequest(browserUrl, { method: "POST", headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ schemaVersion: 1, action: "copy-reviewed-draft", accountStamp,
      parcel: { schemaVersion: 1, source: { projectId: sourceId, revision }, draft } }) }));
}

beforeEach(() => {
  vi.resetAllMocks();
  unexpectedNetwork.mockImplementation(() => { throw new Error("Unexpected fixture network request"); });
  vi.stubEnv("AFTERCUT_GUEST_IMPORT_PREVIEW", "reviewed-copy-v1");
  mocked.bearer.mockReturnValue("fixture-owner-header");
  allow();
  calls.length = 0;
  row = null;
  interrupted = false;
  // A local model of the reviewed unique constraint; no DNS, fetch passthrough,
  // credential interpolation, auth setup, or claim about deployed RLS.
  vi.stubGlobal("fetch", async (resource: string | URL, init?: RequestInit) => {
    const url = new URL(resource);
    const method = init?.method ?? "GET";
    if (url.origin !== storageOrigin || url.pathname !== storagePath || !["GET", "POST"].includes(method)) {
      return unexpectedNetwork(url.origin + url.pathname);
    }
    const headers = new Headers(init?.headers);
    const body = typeof init?.body === "string" ? JSON.parse(init.body) as Record<string, unknown> : undefined;
    calls.push({ method, url, headers, ...(body ? { body } : {}) });
    if (method === "GET") return Response.json(url.searchParams.get("limit") === "0" ? [] : row ? [row] : []);
    if (row) return Response.json([]);
    row = { schema_version: 1, id: cloudId, owner_id: ownerId, revision: cloudRevision, created_at: time, updated_at: time, ...body };
    if (interrupted) throw new Error("Synthetic storage response loss after one write");
    return Response.json([row]);
  });
});

afterEach(() => {
  try { expect(unexpectedNetwork).not.toHaveBeenCalled(); }
  finally { vi.unstubAllGlobals(); vi.unstubAllEnvs(); }
});

test("concurrent approved copies reconcile to one owner-scoped copy and the same redacted receipt", async () => {
  const stamp = await readiness();
  expect(calls[0]?.url.searchParams.get("limit")).toBe("0");
  const responses = await Promise.all([copy(stamp), copy(stamp)]);
  expect(responses.map(response => response.status).sort()).toEqual([200, 201]);
  const results = await Promise.all(responses.map(async response => {
    expect(response.headers.get("Cache-Control")).toContain("no-store");
    return guestImportReply.parse(await response.json());
  }));
  expect(results.map(result => result.receipt.disposition).sort()).toEqual(["created", "existing"]);
  for (const { receipt, accountStamp } of results) {
    expect(accountStamp).toBe(stamp);
    expect(receipt).toMatchObject({ cloudProjectId: cloudId, cloudRevision, source: { projectId: sourceId, revision: sourceRevision } });
  }
  const writes = calls.filter(call => call.method === "POST");
  expect(writes).toHaveLength(2);
  for (const write of writes) {
    expect(write.url.searchParams.get("on_conflict")).toBe("owner_id,guest_source_id");
    expect(write.headers.get("Prefer")).toContain("resolution=ignore-duplicates");
    expect(write.body).toEqual({ topic: draft.topic, release_type: draft.type, language: draft.language,
      guest_source_id: sourceId, guest_source_revision: sourceRevision, guest_payload_digest: expect.stringMatching(/^[a-f0-9]{64}$/) });
  }
  const lookup = calls.at(-1)!;
  expect(lookup.url.searchParams.get("owner_id")).toBe("eq." + ownerId);
  expect(lookup.url.searchParams.get("guest_source_id")).toBe("eq." + sourceId);
  expect(row).toMatchObject({ revision: cloudRevision, guest_source_revision: sourceRevision });
});

test("another approved revision does not overwrite a previous reviewed copy", async () => {
  const stamp = await readiness();
  expect((await copy(stamp)).status).toBe(201);
  const previous = row;
  const duplicate = await copy(stamp, "00000000-0000-4000-8000-000000000035");
  expect(duplicate.status).toBe(409);
  expect(await duplicate.json()).toMatchObject({ code: "IMPORT_CONFLICT" });
  expect(row).toEqual(previous);
});

test("an interrupted storage response returns a quiet failure and an explicit retry reconciles", async () => {
  const stamp = await readiness();
  interrupted = true;
  const response = await copy(stamp);
  expect(response.status).toBe(503);
  const problem = await response.text();
  expect(JSON.parse(problem)).toMatchObject({ code: "UNAVAILABLE" });
  expect(problem).not.toContain("Synthetic storage response loss");
  expect(calls.map(call => call.method)).toEqual(["GET", "POST"]);
  interrupted = false;
  const retry = await copy(stamp);
  expect(retry.status).toBe(200);
  expect(guestImportReply.parse(await retry.json()).receipt).toMatchObject({ disposition: "existing", cloudProjectId: cloudId });
});

test("a stale signed-in browser session and a signed-out browser do not touch account storage", async () => {
  const stamp = await readiness();
  allow("test-session-b");
  const stale = await copy(stamp);
  expect(stale.status).toBe(409);
  expect(await stale.json()).toMatchObject({ code: "STALE" });
  mocked.access.mockResolvedValue({ state: "unauthenticated" });
  expect((await copy(stamp)).status).toBe(401);
  expect(calls.map(call => call.method)).toEqual(["GET"]);
  expect(row).toBeNull();
});
