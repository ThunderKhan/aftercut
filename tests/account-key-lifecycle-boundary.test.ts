import { NextRequest } from "next/server";
import { afterEach, beforeEach, expect, test, vi } from "vitest";

import { GET } from "@/app/api/credentials/route";
import { DELETE, PUT } from "@/app/api/credentials/[provider]/route";
import { credentialListResponse, credentialRemoveResponse, credentialWriteResponse } from "@/services/credentials/contract";

const mocks = vi.hoisted(() => ({ config: vi.fn(), owner: vi.fn(), allowedOrigin: vi.fn(), brandedOwner: vi.fn(),
  reference: vi.fn(), seal: vi.fn(), open: vi.fn(), network: vi.fn() }));
vi.mock("server-only", () => ({}));
vi.mock("@/server/auth/verified-owner", () => ({
  verifyPermanentOwner: mocks.owner, sameOwnerOrigin: mocks.allowedOrigin, isVerifiedVaultOwner: mocks.brandedOwner,
}));
vi.mock("@/server/credentials/config", async existing => ({
  ...await existing<typeof import("@/server/credentials/config")>(), getVaultConfig: mocks.config,
}));
vi.mock("@/server/credentials/encryption", () => ({
  fingerprintCredential: mocks.reference, sealCredential: mocks.seal, openCredential: mocks.open,
}));

const browserOrigin = "http://localhost:3002";
const storageOrigin = "https://key-storage.invalid";
const ownerId = "00000000-0000-4000-8000-000000000040";
const dummy = ["fixture", "not", "issued", "by", "any", "provider"].join("-");
const approvedProvider = "groq";
const keyVersion = "fixture";
const route = { params: Promise.resolve({ provider: approvedProvider }) };

let stored: Record<string, unknown> | null;
let interrupted: boolean;
const calls: { method: string; url: URL }[] = [];
const sessionOwner = (authSessionId = "fixture-session-a") => ({
  authSessionId, ownerId, supabaseUrl: storageOrigin, apply: (response: Response) => response,
});

function metadata() { return GET(new NextRequest(browserOrigin + "/api/credentials")); }
function mutation(method: "PUT" | "DELETE", accountStamp: string, expectedVersion: number | null) {
  const request = new NextRequest(browserOrigin + "/api/credentials/" + approvedProvider, {
    method, headers: { "Content-Type": "application/json" }, body: JSON.stringify({ schemaVersion: 1,
      accountStamp, expectedVersion, ...(method === "PUT" ? { key: dummy } : {}) }),
  });
  return method === "PUT" ? PUT(request, route) : DELETE(request, route);
}

beforeEach(() => {
  vi.resetAllMocks();
  calls.length = 0;
  stored = null;
  interrupted = false;
  mocks.config.mockReturnValue({ auth: { supabaseUrl: storageOrigin }, supabaseSecret: "fixture-internal-header",
    fingerprintKey: Buffer.alloc(32, 1), providers: [approvedProvider], keys: new Map([[keyVersion, true]]) });
  mocks.owner.mockResolvedValue(sessionOwner());
  mocks.allowedOrigin.mockReturnValue(true);
  mocks.brandedOwner.mockImplementation(candidate => candidate?.ownerId === ownerId);
  mocks.seal.mockReturnValue({ keyVersion, nonce: "fixture-envelope", ciphertext: "opaque-test-placeholder", tag: "not-provider-material" });
  mocks.reference.mockImplementation((_config, binding: { version: number }) => binding.version.toString(16).padStart(16, "0"));
  mocks.network.mockImplementation(async (resource: URL, init: RequestInit) => {
    const url = new URL(resource);
    if (url.origin !== storageOrigin || url.pathname !== "/rest/v1/credentials_v1") throw new Error("Unexpected network in fixture");
    const method = init.method ?? "GET";
    calls.push({ method, url });
    function redacted() {
      return stored ? Object.fromEntries(Object.entries(stored).filter(([field]) =>
        !["tag", "nonce", "ciphertext"].includes(field))) : null;
    }
    if (method === "GET") return Response.json(stored ? [redacted()] : []);
    if (typeof init.body !== "string") throw new Error("Expected synthetic storage mutation");
    const fields = JSON.parse(init.body) as Record<string, unknown>;
    if (method === "POST") {
      if (stored) return new Response(null, { status: 409 });
      stored = fields;
    } else if (method === "PATCH") {
      if (!stored || url.searchParams.get("owner_id") !== "eq." + stored.owner_id ||
          url.searchParams.get("provider") !== "eq." + stored.provider ||
          url.searchParams.get("version") !== "eq." + stored.version ||
          (url.searchParams.has("removed") && stored.removed !== false)) return Response.json([]);
      stored = { ...stored, ...fields };
    } else throw new Error("Unsupported fixture method");
    if (interrupted) throw new Error("Synthetic response ambiguity");
    return Response.json([redacted()]);
  });
  vi.stubGlobal("fetch", mocks.network);
});

afterEach(() => {
  try {
    expect(mocks.open).not.toHaveBeenCalled();
    expect(mocks.network.mock.calls).toHaveLength(calls.length);
  } finally { vi.unstubAllGlobals(); }
});

async function stamp() {
  const info = credentialListResponse.parse(await (await metadata()).json());
  expect(info.configured).toBe(true);
  return info.accountStamp!;
}

test("closed vault returns empty metadata and does not attempt either mutation", async () => {
  mocks.config.mockReturnValue(null);
  expect(credentialListResponse.parse(await (await metadata()).json())).toEqual({
    schemaVersion: 1, ok: true, availableProviders: [], configured: false, accountStamp: null, credentials: [], versions: {},
  });
  expect((await mutation("PUT", "a".repeat(32), null)).status).toBe(503);
  expect((await mutation("DELETE", "a".repeat(32), 1)).status).toBe(503);
  expect(calls).toEqual([]);
});

test("legitimate owner can save, replace, and remove; an earlier version cannot remove the replacement", async () => {
  const current = await stamp();
  const initial = await mutation("PUT", current, null);
  expect(initial.status).toBe(200);
  const first = credentialWriteResponse.parse(await initial.json()).credential;
  expect(first).toMatchObject({ version: 1, provider: approvedProvider, status: "configured" });
  expect(initial.headers.get("Cache-Control")).toContain("no-store");
  const replacement = await mutation("PUT", current, first.version);
  expect(replacement.status).toBe(200);
  const second = credentialWriteResponse.parse(await replacement.json()).credential;
  expect(second).toMatchObject({ version: 2, provider: approvedProvider, status: "configured" });
  expect(second.fingerprint).not.toBe(first.fingerprint);
  expect((await mutation("DELETE", current, first.version)).status).toBe(409);
  expect(stored).toMatchObject({ version: 2, removed: false });
  const removed = await mutation("DELETE", current, second.version);
  expect(removed.status).toBe(200);
  expect(credentialRemoveResponse.parse(await removed.json())).toEqual({ schemaVersion: 1, ok: true });
  const list = credentialListResponse.parse(await (await metadata()).json());
  expect(list).toMatchObject({ credentials: [], versions: { groq: 3 } });
  expect(stored).toMatchObject({ version: 3, removed: true, fingerprint: null, key_version: null });
  for (const item of calls.slice(2, 5)) {
    expect(item.url.searchParams.get("owner_id")).toBe("eq." + ownerId);
    expect(item.url.searchParams.get("provider")).toBe("eq." + approvedProvider);
  }
  expect(calls.map(({ method }) => method)).toEqual(["GET", "POST", "PATCH", "PATCH", "PATCH", "GET"]);
});

test("old session cannot write, and ambiguous storage response is curated without an automatic retry", async () => {
  const current = await stamp();
  mocks.owner.mockResolvedValue(sessionOwner("fixture-session-b"));
  expect((await mutation("PUT", current, null)).status).toBe(409);
  expect((await mutation("DELETE", current, 1)).status).toBe(409);
  expect(calls.map(({ method }) => method)).toEqual(["GET"]);
  mocks.owner.mockResolvedValue(null);
  expect((await mutation("PUT", current, null)).status).toBe(401);
  expect(calls).toHaveLength(1);
  mocks.owner.mockResolvedValue(sessionOwner());
  interrupted = true;
  const response = await mutation("PUT", current, null);
  expect(response.status).toBe(503);
  const body = await response.text();
  expect(JSON.parse(body)).toMatchObject({ code: "UNAVAILABLE" });
  expect(body).not.toContain(dummy);
  expect(body).not.toContain("Synthetic response ambiguity");
  expect(calls.map(({ method }) => method)).toEqual(["GET", "POST"]);
  interrupted = false;
  const readback = credentialListResponse.parse(await (await metadata()).json());
  expect(readback).toMatchObject({ versions: { groq: 1 } });
});
