import { NextRequest, type NextResponse } from "next/server";
import { afterEach, beforeEach, expect, test, vi } from "vitest";

import { GET, PATCH } from "@/app/api/studio/account/route";
import { GET as sessionStatus } from "@/app/auth/session-status/route";
import { previewOrigin } from "@/server/auth/config";

vi.mock("server-only", () => ({}));
const getUser = vi.fn();
const updateUser = vi.fn();
vi.mock("@/server/auth/session", () => ({
  hasRestrictedSessionCookie: (request: NextRequest) => request.cookies.has("aftercut-restricted-google"),
  createRestrictedSession: () => ({ client: { auth: { getUser, updateUser } }, apply: (response: NextResponse) => response }),
}));

const project = "https://" + "a".repeat(20) + ".supabase.co";
const id = "00000000-0000-4000-8000-000000000001";
const subject = "subject-fixture";
const email = "reviewer@example.invalid";
const avatar = "https://lh3.googleusercontent.com/a-/illustration-fixture=s96-c";
const profile = {
  id, email, is_anonymous: false, confirmed_at: "2026-12-01", email_confirmed_at: "2026-12-01",
  app_metadata: { provider: "google", providers: ["google"] },
  user_metadata: { avatar_url: "https://outside.example.invalid/forged", given_name: "Password fallback" },
  identities: [{ id: subject, user_id: id, provider: "google",
    identity_data: { sub: subject, email, email_verified: true, given_name: "River", family_name: "Guest", picture: avatar } }],
};

beforeEach(() => {
  for (const [name, value] of Object.entries({
    NODE_ENV: "development", AFTERCUT_AUTH_ORIGIN: previewOrigin, AFTERCUT_AUTH_PREVIEW: "public-google-v1",
    AFTERCUT_AUTH_GOOGLE: "on", AFTERCUT_AUTH_EMAIL: "off", AFTERCUT_PUBLIC_GOOGLE_PROJECT: project,
    NEXT_PUBLIC_SUPABASE_URL: project, NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: "sb_publishable_" + "x".repeat(24),
  })) vi.stubEnv(name, value);
  getUser.mockResolvedValue({ data: { user: profile }, error: null });
});
afterEach(() => { vi.unstubAllEnvs(); vi.resetAllMocks(); });

function request(path: string, options: { reveal?: boolean; cookie?: string; cross?: boolean; body?: object } = {}) {
  return new NextRequest(previewOrigin + path, {
    method: options.body ? "PATCH" : "GET",
    headers: { host: "localhost:3002", "sec-fetch-site": options.cross ? "cross-site" : "same-origin",
      origin: options.cross ? "https://outside.example.invalid" : previewOrigin,
      cookie: options.cookie ?? "aftercut-restricted-google=fixture",
      ...(options.reveal ? { "x-aftercut-reveal-email": "1" } : {}),
      ...(options.body ? { "content-type": "application/json" } : {}),
    },
    ...(options.body ? { body: JSON.stringify(options.body) } : {}),
  });
}
const endpoint = "/api/studio/account";

test("ordinary status returns just the safe names and verified avatar, and account email is masked until explicit reveal", async () => {
  const summary = await sessionStatus(request("/auth/session-status"));
  expect(await summary.json()).toEqual({
    signedIn: true, access: "studio", account: { name: "River Guest", avatarUrl: avatar },
  });
  const normal = await GET(request(endpoint));
  expect(normal.headers.get("Cache-Control")).toContain("no-store");
  const account = await normal.json();
  expect(account).toMatchObject({ firstName: "River", lastName: "Guest", emailPreview: "••••••@••••••" });
  expect(account.email).toBeUndefined();
  expect(JSON.stringify(account)).not.toContain(email);
  expect(await (await GET(request(endpoint, { reveal: true }))).json()).toMatchObject({ email });
});

test("a malicious external avatar or one from writable metadata is never used", async () => {
  const identity = profile.identities[0]!;
  getUser.mockResolvedValue({ data: { user: { ...profile, identities: [{ ...identity,
    identity_data: { ...identity.identity_data, picture: avatar + "?extra=1" },
  }] } }, error: null });
  expect(await (await sessionStatus(request("/auth/session-status"))).json()).toEqual({
    signedIn: true, access: "studio", account: { name: "River Guest", avatarUrl: null },
  });
});

test("owner and cross-site requests are rejected; the only accepted mutation saves both same-account name fields", async () => {
  expect((await GET(request(endpoint, { cookie: "aftercut-preview-auth=legacy" }))).status).toBe(401);
  expect((await GET(request(endpoint, { cross: true, reveal: true }))).status).toBe(404);
  expect(getUser).not.toHaveBeenCalled();
  const { revision } = await (await GET(request(endpoint))).json();
  const change = { firstName: "Avery", lastName: "Slate", revision };
  expect((await PATCH(request(endpoint, { body: { ...change, email } }))).status).toBe(400);
  expect((await PATCH(request(endpoint, { body: { ...change, revision: "a".repeat(64) } }))).status).toBe(409);
  expect(updateUser).not.toHaveBeenCalled();
  updateUser.mockResolvedValue({ data: { user: { ...profile, user_metadata: {
    ...profile.user_metadata, aftercut_first_name: "Avery", aftercut_last_name: "Slate",
  } } }, error: null });
  const result = await PATCH(request(endpoint, { body: change }));
  expect(result.status).toBe(200);
  expect(await result.json()).toMatchObject({ firstName: "Avery", lastName: "Slate", name: "Avery Slate" });
  expect(updateUser).toHaveBeenCalledExactlyOnceWith({ data: { aftercut_first_name: "Avery", aftercut_last_name: "Slate" } });
});

test("a non-authoritative linked Google identity does not contribute an avatar to a password account", async () => {
  for (const [key, val] of [
    ["AFTERCUT_AUTH_PREVIEW", "public-google-password-v1"], ["AFTERCUT_AUTH_EMAIL", "on"],
    ["AFTERCUT_PUBLIC_GOOGLE_PASSWORD_PROJECT", project],
  ] as const) vi.stubEnv(key, val);
  getUser.mockResolvedValue({ data: { user: {
    ...profile, app_metadata: { provider: "email", providers: ["email", "google"] },
    identities: [
      { id, user_id: id, provider: "email", identity_data: { sub: id, email, email_verified: true } },
      ...profile.identities,
    ],
  } }, error: null });
  expect(await (await sessionStatus(request("/auth/session-status"))).json()).toEqual({
    signedIn: true, access: "studio", account: { name: "Password fallback", avatarUrl: null },
  });
});
