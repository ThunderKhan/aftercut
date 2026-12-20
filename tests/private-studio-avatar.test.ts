import { randomUUID } from "node:crypto";
import { NextRequest } from "next/server";
import sharp from "sharp";
import { expect, test, vi } from "vitest";

import { GET as closedRead, PUT as closedWrite, DELETE as closedRemove } from "@/app/api/studio/avatar/route";
import { previewOrigin } from "@/server/auth/config";
import { normalizePreparedStudioAvatar } from "@/server/auth/normalize-studio-avatar";
import { createPrivateStudioAvatarHandlers, privateAvatarObjectKey,
  type PrivateStudioAvatarStore } from "@/server/auth/private-studio-avatar";
import { accountAvatarLimits } from "@/services/account-avatar-lifecycle";

vi.mock("server-only", () => ({}));

const path = "/api/studio/avatar";
const ownerA = "00000000-0000-4000-8000-000000000001";
const ownerB = "00000000-0000-4000-8000-000000000002";
const session = "00000000-0000-4000-8000-000000000003";
const request = (method: string, options: { avatar?: Uint8Array<ArrayBuffer>; match?: string; owner?: string;
  path?: string; origin?: string; type?: string } = {}) => new NextRequest(previewOrigin + (options.path ?? path), {
  method, headers: { host: "localhost:3002", origin: options.origin ?? previewOrigin,
    "sec-fetch-site": options.origin ? "cross-site" : "same-origin", cookie: "fixture=" + (options.owner ?? ownerA),
    ...(options.match ? { "if-match": options.match } : {}),
    ...(options.avatar ? { "content-type": options.type ?? "image/png" } : {}) },
  ...(options.avatar ? { body: options.avatar } : {}),
});
const pixels = async (size = 16, tint = "#9b3311", metadata = false) => Uint8Array.from(await (
  metadata ? sharp({ create: { width: size, height: size, channels: 4, background: tint } }).withExif({
    IFD0: { Copyright: "private-avatar-fixture" },
  }) : sharp({ create: { width: size, height: size, channels: 4, background: tint } })
).png().toBuffer());

function fixture() {
  const rows = new Map<string, { bytes: Uint8Array | null; revision: string | null }>();
  const noAvatar = { bytes: null, revision: null };
  const store = {
    readActive: vi.fn<PrivateStudioAvatarStore["readActive"]>(async account => rows.get(account.ownerId) ?? noAvatar),
    replace: vi.fn<PrivateStudioAvatarStore["replace"]>(async (account, revision, avatar) => {
      if ((rows.get(account.ownerId) ?? noAvatar).revision !== revision) return { state: "stale" };
      const next = randomUUID();
      rows.set(account.ownerId, { bytes: avatar.bytes, revision: next });
      return { state: "committed", revision: next };
    }),
    revoke: vi.fn<PrivateStudioAvatarStore["revoke"]>(async (account, revision) => {
      if ((rows.get(account.ownerId) ?? noAvatar).revision !== revision) return { state: "stale" };
      const next = randomUUID();
      rows.set(account.ownerId, { bytes: null, revision: next });
      return { state: "committed", revision: next };
    }),
  };
  const authorize = vi.fn(async (input: NextRequest) => {
    const ownerId = input.cookies.get("fixture")?.value;
    return ownerId === ownerA || ownerId === ownerB ? { ownerId, sessionId: session } : null;
  });
  return { store, authorize, route: createPrivateStudioAvatarHandlers({ authorize, store }) };
}

test("deployed route cannot read, write or remove an image without an explicitly bound private adapter", async () => {
  for (const [method, call] of [["GET", closedRead], ["PUT", closedWrite], ["DELETE", closedRemove]] as const) {
    const response = await call(request(method));
    expect(response.status).toBe(404);
    expect(response.headers.get("cache-control")).toContain("no-store");
  }
});

test("native re-encoding strips private PNG metadata and rejects an invalid decoder input", async () => {
  const source = await pixels(16, "#9b3311", true);
  expect((await sharp(source).metadata()).exif?.includes("private-avatar-fixture")).toBe(true);
  const clean = await normalizePreparedStudioAvatar(source, new AbortController().signal);
  expect(clean).toMatchObject({ width: 16, height: 16 });
  const result = await sharp(clean!.bytes).metadata();
  expect(result).toMatchObject({ format: "png", width: 16, height: 16 });
  expect(result.exif).toBeUndefined();
  expect(result.icc).toBeUndefined();
  expect(await normalizePreparedStudioAvatar(source.subarray(0, -15), new AbortController().signal)).toBeNull();
  expect(await normalizePreparedStudioAvatar(await pixels(257), new AbortController().signal)).toBeNull();
  expect(await normalizePreparedStudioAvatar(source, AbortSignal.abort())).toBeNull();
});

test("reject cross-origin, target selectors, invalid media and oversized bytes without writing", async () => {
  const { route, store, authorize } = fixture();
  const avatar = await pixels();
  expect((await route.GET(request("GET", { path: path + "?owner=" + ownerA }))).status).toBe(404);
  expect((await route.PUT(request("PUT", { avatar, origin: "https://other.example.invalid" }))).status).toBe(404);
  expect(authorize).not.toHaveBeenCalled();
  expect((await route.GET(request("GET", { owner: "guest" }))).status).toBe(404);
  expect((await route.PUT(request("PUT", { avatar, match: '"none"', type: "text/html" }))).status).toBe(422);
  expect((await route.PUT(request("PUT", { avatar, match: '"none"' }))).status).toBe(200);
  store.replace.mockClear();
  expect((await route.PUT(request("PUT", { avatar: new Uint8Array(accountAvatarLimits.normalizedBytes + 1),
    match: '"none"' }))).status).toBe(422);
  expect(store.replace).not.toHaveBeenCalled();
  expect(privateAvatarObjectKey(ownerA, "../" + ownerB)).toBeNull();
});

test("isolates reads, keeps prior image on unknown writes, and preserves tombstone revisions", async () => {
  const { route, store } = fixture();
  const avatar = await pixels();
  const saved = await route.PUT(request("PUT", { avatar, match: '"none"' }));
  const { revision } = await saved.json();
  const first = await route.GET(request("GET"));
  expect(first.status).toBe(200);
  expect(first.headers.get("cross-origin-resource-policy")).toBe("same-origin");
  expect(first.headers.get("cache-control")).toContain("no-store");
  expect(first.headers.get("content-type")).toBe("image/png");
  expect((await route.GET(request("GET", { owner: ownerB }))).headers.get("etag")).toBe('"none"');
  store.replace.mockResolvedValueOnce({ state: "unknown" });
  const match = '"' + revision + '"';
  expect(await (await route.PUT(request("PUT", { avatar, match }))).json()).toEqual({ state: "unconfirmed" });
  expect((await route.GET(request("GET"))).headers.get("etag")).toBe(match);
  expect((await route.DELETE(request("DELETE", { owner: ownerB, match }))).status).toBe(409);
  const removed = await route.DELETE(request("DELETE", { match }));
  expect(removed.status).toBe(200);
  const tombstone = await removed.json();
  const noAvatar = await route.GET(request("GET"));
  expect(noAvatar.status).toBe(404);
  expect(noAvatar.headers.get("etag")).toBe('"' + tombstone.revision + '"');
  expect((await route.PUT(request("PUT", { avatar, match }))).status).toBe(409);
  expect((await route.PUT(request("PUT", { avatar, match: noAvatar.headers.get("etag")! }))).status).toBe(200);
});
