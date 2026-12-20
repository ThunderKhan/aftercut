import { createHash } from "node:crypto";
import { NextRequest, type NextResponse } from "next/server";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { POST as start } from "@/app/auth/signup/route";
import { GET as complete } from "@/app/auth/signup/callback/route";
import { GET as read, POST as save } from "@/app/api/profile/route";
import { getSignupConfig, signupCallback, validGoogleDestination } from "@/server/auth/google-signup";
import { isGooglePkceDestination, isSupabaseAuthorizeDestination } from "@/server/auth/google-oauth";
import { previewOrigin } from "@/server/auth/config";

vi.mock("server-only", () => ({}));
// The preview runs in Linux/WSL. Supply only the missing platform probes
// for these offline fixtures on native Windows. No local directory is used.
vi.mock("node:fs", async importOriginal => {
  const fs = await importOriginal<typeof import("node:fs")>();
  return { ...fs, constants: { ...fs.constants, O_NOFOLLOW: fs.constants.O_NOFOLLOW || 1 } };
});
vi.mock("@/server/auth/mfa-local", async importOriginal => ({
  ...await importOriginal<typeof import("@/server/auth/mfa-local")>(),
  mfaDirectoryReady: async () => true,
}));

const project = "https://" + "a".repeat(20) + ".supabase.co";
const subject = "1".repeat(21);
const ownerId = "00000000-0000-4000-8000-000000000001";
const otherId = "00000000-0000-4000-8000-000000000002";
const revision = "00000000-0000-4000-8000-000000000003";
const user = {
  id: ownerId, is_anonymous: false,
  email_confirmed_at: "2026-12-01T00:00:00Z", confirmed_at: "2026-12-01T00:00:00Z",
  app_metadata: { provider: "google", providers: ["google"] },
  identities: [{ provider: "google", user_id: ownerId, id: subject,
    identity_data: { sub: subject, given_name: "Rae", family_name: "Liu" } }],
};
const sameOrigin = { host: "localhost:3002", origin: previewOrigin, "sec-fetch-site": "same-origin" };
const network = vi.fn<typeof fetch>();

beforeEach(() => {
  vi.stubGlobal("fetch", network);
  if (!process.getuid) vi.stubGlobal("process", Object.assign(Object.create(process), { getuid: () => 1000 }));
  for (const [key, value] of Object.entries({
    NODE_ENV: "development",
    AFTERCUT_AUTH_PREVIEW: "local",
    AFTERCUT_AUTH_ORIGIN: previewOrigin,
    AFTERCUT_AUTH_GOOGLE: "on",
    AFTERCUT_AUTH_EMAIL: "off",
    NEXT_PUBLIC_SUPABASE_URL: project,
    NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: "sb_publishable_" + "x".repeat(24),
    AFTERCUT_BYOK_BOUND_PID: String(process.pid),
    AFTERCUT_GOOGLE_SIGNUP_PROJECT: project,
    AFTERCUT_GOOGLE_SIGNUP_SUBJECT: subject,
    AFTERCUT_GOOGLE_SIGNUP_PREVIEW: "approved-google-only-v1",
    AFTERCUT_PROFILE_PREVIEW: "owner-rls-v1",
    AFTERCUT_AUTH_MFA_PREVIEW: "owner-totp-v1",
    AFTERCUT_AUTH_MFA_OWNER_ID: ownerId,
  })) vi.stubEnv(key, value);
});

afterEach(() => {
  network.mockReset();
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  vi.useRealTimers();
});

function cookies(response: NextResponse) {
  return response.cookies.getAll().filter(c => c.value).map(c => c.name + "=" + c.value).join("; ");
}

async function begin() {
  const response = await start(new NextRequest(previewOrigin + "/auth/signup", { method: "POST", headers: sameOrigin }));
  expect(response.status).toBe(303);
  const url = new URL(response.headers.get("location")!);
  expect(url.origin + url.pathname).toBe(project + "/auth/v1/authorize");
  expect(url.searchParams.get("redirect_to")).toBe(previewOrigin + signupCallback);
  expect(url.searchParams.get("code_challenge_method")).toBe("s256");
  expect(cookies(response)).toMatch(/^aftercut-google-signup=[A-Za-z0-9_-]{43}$/u);
  return { cookie: cookies(response), challenge: url.searchParams.get("code_challenge") };
}

function callback(cookie: string, query = "code=example") {
  return complete(new NextRequest(previewOrigin + signupCallback + "?" + query, {
    headers: { host: sameOrigin.host, cookie },
  }));
}

// The actual pinned SDK builds and consumes PKCE and SSR cookies. All HTTP
// including the SDK's HS256 user validation is intercepted inside this test.
function mockAuth(options: { claims?: object; identity?: object; rows?: unknown } = {}) {
  const now = Math.floor(Date.now() / 1000);
  const encode = (input: object) => Buffer.from(JSON.stringify(input)).toString("base64url");
  const claims = { iss: project + "/auth/v1", sub: ownerId, session_id: otherId, role: "authenticated",
    aud: "authenticated", aal: "aal1", is_anonymous: false, exp: now + 3600, iat: now,
    amr: [{ method: "oauth", timestamp: now }], ...options.claims };
  const token = [encode({ alg: "HS256", typ: "JWT" }), encode(claims), encode({ test: true })].join(".");
  const identity = { ...user, ...options.identity };
  network.mockImplementation(async input => {
    const target = new URL(input instanceof Request ? input.url : input);
    if (target.origin !== project) throw new Error("Unexpected origin");
    switch (target.pathname) {
      case "/auth/v1/token":
        return Response.json({ access_token: token, refresh_token: "local", expires_in: 3600, user: identity });
      case "/auth/v1/user": return Response.json(identity);
      case "/rest/v1/aftercut_profiles": return Response.json(options.rows ?? []);
      default: throw new Error("Unexpected request");
    }
  });
}

test("guarded Google starts require their own exact PKCE destination without changing the legacy base check", () => {
  const config = getSignupConfig()!;
  const authorize = new URL(project + "/auth/v1/authorize");
  authorize.search = new URLSearchParams({
    provider: "google", redirect_to: previewOrigin + signupCallback,
    code_challenge_method: "s256", code_challenge: "a".repeat(43),
  }).toString();
  expect(validGoogleDestination(authorize, config.auth)).toBe(true);
  expect(isGooglePkceDestination(authorize, config.auth, "/auth/callback")).toBe(false);
  authorize.searchParams.set("redirect_to", previewOrigin + "/auth/callback");
  expect(isGooglePkceDestination(authorize, config.auth, "/auth/callback")).toBe(true);
  expect(validGoogleDestination(authorize, config.auth)).toBe(false);

  for (const change of [
    (url: URL) => url.searchParams.append("provider", "google"),
    (url: URL) => url.searchParams.set("code_challenge_method", "plain"),
    (url: URL) => url.searchParams.set("code_challenge", "short"),
    (url: URL) => { url.hash = "#unexpected"; },
  ]) {
    const unexpected = new URL(authorize);
    change(unexpected);
    expect(isGooglePkceDestination(unexpected, config.auth, "/auth/callback")).toBe(false);
    expect(isSupabaseAuthorizeDestination(unexpected, config.auth)).toBe(true);
  }

  authorize.username = "unexpected";
  expect(isSupabaseAuthorizeDestination(authorize, config.auth)).toBe(false);
});

test.each([
  ["NODE_ENV", "production"], ["AFTERCUT_GOOGLE_SIGNUP_PREVIEW", ""],
  ["AFTERCUT_GOOGLE_SIGNUP_PROJECT", "another-project"], ["AFTERCUT_GOOGLE_SIGNUP_SUBJECT", ""],
  ["AFTERCUT_AUTH_ORIGIN", "http://127.0.0.1:3002"], ["AFTERCUT_BYOK_BOUND_PID", ""],
  ["AFTERCUT_PROFILE_PREVIEW", ""], ["AFTERCUT_AUTH_EMAIL", "on"],
])("signup stays closed with an unqualified %s", async (key, value) => {
  vi.stubEnv("AFTERCUT_AUTH_EMAIL_RECIPIENT", "local@example.invalid");
  vi.stubEnv(key, value);
  expect(getSignupConfig()).toBeNull();
  expect((await start(new NextRequest(previewOrigin + "/auth/signup", { method: "POST", headers: sameOrigin }))).status).toBe(404);
  expect(network).not.toHaveBeenCalled();
});

test("cross-origin starts and unrelated, duplicate or replayed callbacks never exchange codes", async () => {
  const request = new NextRequest(previewOrigin + "/auth/signup", {
    method: "POST", headers: { ...sameOrigin, origin: "https://example.invalid" },
  });
  expect((await start(request)).status).toBe(404);
  const { cookie } = await begin();
  for (const response of [
    await callback("aftercut-preview-auth-code-verifier=login"),
    await callback(cookie, "code=one&code=two"),
    await callback(cookie),
    await callback((await begin()).cookie, "code=one&next=/studio"),
    await callback((await begin()).cookie, "error=denied"),
  ]) {
    expect(response.headers.get("location")).toBe("/signup?result=failed");
    expect(cookies(response)).toBe("");
  }
  expect(network).not.toHaveBeenCalled();
});

test("expired intent never dispatches an exchange", async () => {
  const { cookie } = await begin();
  vi.useFakeTimers();
  vi.setSystemTime(Date.now() + 601000);
  expect(cookies(await callback(cookie))).toBe("");
  expect(network).not.toHaveBeenCalled();
});

test.each([
  { claims: { iss: "https://other.invalid/auth/v1" } },
  { claims: { sub: otherId } },
  { claims: { amr: [] } },
  { identity: { is_anonymous: true } },
  { identity: { identities: [{ ...user.identities[0], id: "other" }] } },
  { identity: { identities: [...user.identities, { provider: "email" }] } },
])("a conflicting identity or invalid claim never promotes a session", async options => {
  mockAuth(options);
  const result = await callback((await begin()).cookie);
  expect(result.headers.get("location")).toBe("/signup?result=failed");
  expect(cookies(result)).toBe("");
});

test("an approved Google subject promotes a session once, never a verifier or profile write", async () => {
  vi.stubEnv("AFTERCUT_AUTH_MFA_OWNER_ID", undefined);
  mockAuth();
  const { cookie, challenge } = await begin();
  const result = await callback(cookie);
  const data = JSON.parse(String(network.mock.calls[0]?.[1]?.body));
  expect(createHash("sha256").update(data.code_verifier).digest("base64url")).toBe(challenge);
  expect(result.headers.get("location")).toBe("/profile");
  expect(cookies(result)).toMatch(/^aftercut-preview-auth/);
  expect(cookies(result)).not.toMatch(/verifier|signup/);
  expect(result.headers.get("cache-control")).toContain("no-store");
  const calls = network.mock.calls.length;
  expect(cookies(await callback(cookie))).toBe("");
  expect((await read(profileRequest(cookies(result)))).status).toBe(404);
  expect(network).toHaveBeenCalledTimes(calls);
});

function profileRequest(cookie: string, payload?: object) {
  return new NextRequest(previewOrigin + "/api/profile", {
    headers: { ...sameOrigin, cookie, "Content-Type": "application/json" },
    ...(payload ? { method: "POST", body: JSON.stringify(payload) } : {}),
  });
}

test("AAL1 never reaches the profile table, even for the configured owner", async () => {
  mockAuth();
  const session = cookies(await callback((await begin()).cookie));
  expect(session).toMatch(/^aftercut-preview-auth/);
  expect((await read(profileRequest(session))).status).toBe(401);
  expect(network.mock.calls.some(([url]) => String(url).includes("/rest/"))).toBe(false);
});

test("profile requests validate names, reject a stale session, and constrain inserts and updates", async () => {
  const claims = { aal: "aal2" };
  mockAuth({ claims });
  const cookie = cookies(await callback((await begin()).cookie));
  const response = await read(profileRequest(cookie));
  expect(response.status).toBe(200);
  const profile = await response.json();
  expect(profile).toMatchObject({ firstName: "Rae", lastName: "Liu", revision: null });
  const edit = { firstName: " Mika ", lastName: "Liu", session: profile.session, expectedRevision: null };
  for (const invalid of [{ firstName: " " }, { firstName: "x".repeat(81) }, { lastName: "a\u200bb" }, { ownerId: otherId }]) {
    expect((await save(profileRequest(cookie, { ...edit, ...invalid }))).status).toBe(400);
  }
  expect((await save(profileRequest(cookie, { ...edit, session: "0".repeat(64) }))).status).toBe(409);
  const row = { first_name: "Mika", last_name: "Liu", owner_id: ownerId, revision };
  mockAuth({ claims, rows: [row] });
  expect((await save(profileRequest(cookie, edit))).status).toBe(200);
  const insert = network.mock.calls.at(-1)?.[1];
  expect(insert?.method).toBe("POST");
  expect(JSON.parse(String(insert?.body))).toEqual({ first_name: "Mika", last_name: "Liu" });
  mockAuth({ claims });
  expect((await save(profileRequest(cookie, { ...edit, expectedRevision: revision }))).status).toBe(409);
  const [url, patch] = network.mock.calls.at(-1)!;
  expect(patch?.method).toBe("PATCH");
  expect(String(url)).toContain("owner_id=eq." + ownerId);
  expect(String(url)).toContain("revision=eq." + revision);
  expect(JSON.parse(String(patch?.body)).expected_revision).toBe(revision);
  const nextRevision = "00000000-0000-4000-8000-000000000004";
  mockAuth({ claims, rows: [{ ...row, revision: nextRevision }] });
  const updated = await save(profileRequest(cookie, { ...edit, expectedRevision: revision }));
  expect(updated.status).toBe(200);
  expect((await updated.json()).revision).toBe(nextRevision);
  mockAuth({ claims, rows: [{ ...row, owner_id: otherId }] });
  expect((await read(profileRequest(cookie))).status).toBe(503);
});
