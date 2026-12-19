import { NextRequest, type NextResponse } from "next/server";
import { afterEach, beforeEach, expect, test, vi } from "vitest";

import { GET } from "@/app/auth/session-status/route";
import { previewOrigin } from "@/server/auth/config";

vi.mock("server-only", () => ({}));
const getUser = vi.fn();
const apply = vi.fn((response: NextResponse) => response);
vi.mock("@/server/auth/session", () => ({
  createPreviewSession: () => ({ client: { auth: { getUser } }, apply }),
}));

function check(cookie = "aftercut-preview-auth.0=fixture", site = "same-origin") {
  return GET(new NextRequest(previewOrigin + "/auth/session-status", {
    headers: { host: "localhost:3002", "sec-fetch-site": site, cookie },
  }));
}

beforeEach(() => {
  for (const [key, value] of Object.entries({
    NODE_ENV: "development", AFTERCUT_AUTH_ORIGIN: previewOrigin, AFTERCUT_AUTH_PREVIEW: "local",
    AFTERCUT_AUTH_GOOGLE: "on", AFTERCUT_AUTH_EMAIL: "off",
    NEXT_PUBLIC_SUPABASE_URL: "https://" + "a".repeat(20) + ".supabase.co",
    NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: "sb_publishable_" + "x".repeat(24),
  })) vi.stubEnv(key, value);
});
afterEach(() => { vi.resetAllMocks(); vi.unstubAllEnvs(); });

test("uses no provider for guests, verifier-only cookies, foreign callers or disabled preview", async () => {
  for (const response of [await check(""), await check("aftercut-preview-auth-code-verifier=x"),
    await check(undefined, "cross-site")]) {
    expect(await response.json()).toEqual({ signedIn: false });
    expect(response.headers.get("Cache-Control")).toContain("no-store");
  }
  vi.stubEnv("NODE_ENV", "production");
  expect(await (await check()).json()).toEqual({ signedIn: false });
  expect(getUser).not.toHaveBeenCalled();
});

test("returns only a private boolean after verification and only applies session updates", async () => {
  getUser.mockResolvedValue({ data: { user: { confirmed_at: "present", is_anonymous: false,
    email: "private@example.invalid", id: "private" } }, error: null });
  const response = await check();
  expect(await response.json()).toEqual({ signedIn: true });
  expect(response.headers.get("Cache-Control")).toMatch(/private, no-store/);
  expect(apply).toHaveBeenCalledWith(response, true);
});

test("unverified, anonymous, expired and unavailable sessions fail closed without cookie writes", async () => {
  for (const user of [null, { confirmed_at: null, is_anonymous: false }, { confirmed_at: "present", is_anonymous: true }]) {
    getUser.mockResolvedValueOnce({ data: { user }, error: null });
    expect(await (await check()).json()).toEqual({ signedIn: false });
  }
  getUser.mockResolvedValueOnce({ data: { user: null }, error: { message: "expired" } });
  expect(await (await check()).json()).toEqual({ signedIn: false });
  getUser.mockRejectedValueOnce(new Error("unavailable"));
  expect(await (await check()).json()).toEqual({ signedIn: false });
  expect(apply).not.toHaveBeenCalled();
});
