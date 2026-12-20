// The pinned SDK is real; *all* HTTP is intercepted. No live Google account,
// Supabase user, token, database, or provider is required or contacted.
import { createHash } from "node:crypto";
import { NextRequest, type NextResponse } from "next/server";
import { afterEach, beforeEach, expect, test, vi } from "vitest";

import { GET as finish } from "@/app/auth/callback/route";
import { POST as start } from "@/app/auth/google/route";
import { GET as sessionStatus } from "@/app/auth/session-status/route";
import { POST as signout } from "@/app/auth/signout/route";
import { POST as ownerMfa } from "@/app/auth/mfa/route";
import { GET as profile } from "@/app/api/profile/route";
import { GET as projects } from "@/app/api/projects/route";
import { GET as importStatus, POST as importGuest } from "@/app/api/import/route";
import { GET as credentials } from "@/app/api/credentials/route";
import { GET as generation, POST as generate } from "@/app/api/generate/route";
import { POST as discoverModels } from "@/app/api/generate/models/route";
import { getPreviewAuth, previewOrigin } from "@/server/auth/config";

vi.mock("server-only", () => ({}));

const project = "https://" + "a".repeat(20) + ".supabase.co";
const subject = "318" + "2".repeat(18);
const email = "tester@example.invalid";
const id = "00000000-0000-4000-8000-000000000001";
const sid = "00000000-0000-4000-8000-000000000002";
const prefix = "aftercut-restricted-google";
const headers = { host: "localhost:3002", origin: previewOrigin, "sec-fetch-site": "same-origin" };
const http = vi.fn<typeof fetch>();
const now = () => Math.floor(Date.now() / 1000);
const b64 = (value: object) => Buffer.from(JSON.stringify(value)).toString("base64url");
const who = {
  id, email, aud: "authenticated", role: "authenticated", is_anonymous: false,
  confirmed_at: "2026-12-01T12:00:00Z", email_confirmed_at: "2026-12-01T12:00:00Z",
  app_metadata: { provider: "google", providers: ["google"] },
  identities: [{ id: subject, provider: "google", user_id: id,
    identity_data: { sub: subject, email, email_verified: true } }],
};
const providerTokenSentinel = "upstream-google-test-only";
const upstreamRefresh = "upstream-refresh-test-only";
const secondId = "00000000-0000-4000-8000-000000000003";
const secondSubject = "217" + "3".repeat(18);
const secondEmail = "another-reviewer@example.invalid";
const secondUser: typeof who = { ...who, id: secondId, email: secondEmail, identities: [{
  id: secondSubject, provider: "google", user_id: secondId,
  identity_data: { sub: secondSubject, email: secondEmail, email_verified: true },
}] };

beforeEach(() => {
  vi.stubGlobal("fetch", http);
  for (const [key, val] of Object.entries({
    NODE_ENV: "development", AFTERCUT_AUTH_ORIGIN: previewOrigin,
    AFTERCUT_AUTH_PREVIEW: "restricted-google-v1", AFTERCUT_AUTH_GOOGLE: "on", AFTERCUT_AUTH_EMAIL: "off",
    AFTERCUT_RESTRICTED_GOOGLE_PROJECT: project, AFTERCUT_RESTRICTED_GOOGLE_SUBJECT: subject,
    AFTERCUT_RESTRICTED_GOOGLE_EMAIL: email, NEXT_PUBLIC_SUPABASE_URL: project,
    NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: "sb_publishable_" + "x".repeat(24),
  })) vi.stubEnv(key, val);
});
afterEach(() => { http.mockReset(); vi.unstubAllGlobals(); vi.unstubAllEnvs(); });

function authFixture(options: { account?: typeof who; user?: object; claims?: object; exchangeUser?: object } = {}) {
  const base = options.account ?? who;
  const verified = { ...base, ...options.user };
  const claims = { iss: project + "/auth/v1", sub: base.id, session_id: sid, role: "authenticated",
    aud: "authenticated", aal: "aal1", is_anonymous: false, exp: now() + 3600, iat: now(),
    amr: [{method: "oauth", timestamp: now()}], ...options.claims };
  // In this symmetric-algorithm fixture, the SDK validates via /auth/v1/user.
  const token = [b64({ alg: "HS256", typ: "JWT" }), b64(claims), b64({ fixture: true })].join(".");
  http.mockImplementation(async input => {
    const url = new URL(input instanceof Request ? input.url : input);
    if (url.origin !== project) throw new Error("Unexpected fixture origin");
    if (url.pathname === "/auth/v1/token") return Response.json({
      access_token: token, refresh_token: "local", expires_in: 3600, token_type: "bearer",
      provider_token: providerTokenSentinel, provider_refresh_token: upstreamRefresh,
      user: { ...verified, ...options.exchangeUser },
    });
    if (url.pathname === "/auth/v1/user") return Response.json(verified);
    if (url.pathname === "/auth/v1/logout") return new Response(null, { status: 204 });
    throw new Error("Unexpected fixture path: " + url.pathname);
  });
}
const cookieHeader = (r: NextResponse) => r.cookies.getAll().filter(c => c.value)
  .map(c => c.name + "=" + c.value).join("; ");
const sessionCookies = (r: NextResponse) => r.cookies.getAll().filter(c => c.value &&
  (c.name === prefix || new RegExp("^" + prefix + "\\.\\d+$").test(c.name)));
const ownerAndGuestCookies = "aftercut-preview-auth=owner-fixture; guest-choice=keep";

function restrictedStatus(cookie: string) {
  return sessionStatus(new NextRequest(previewOrigin + "/auth/session-status", {
    headers: { host: headers.host, "sec-fetch-site": "same-origin", cookie },
  }));
}

function mockPaths() {
  return http.mock.calls.map(([input]) => new URL(input instanceof Request ? input.url : input).pathname);
}

async function begin() {
  const r = await start(new NextRequest(previewOrigin + "/auth/google", {method: "POST", headers}));
  expect(r.status).toBe(303);
  const url = new URL(r.headers.get("location")!);
  expect(url.origin + url.pathname).toBe(project + "/auth/v1/authorize");
  expect(url.searchParams.get("provider")).toBe("google");
  expect(url.searchParams.get("redirect_to")).toBe(previewOrigin + "/auth/callback");
  expect(url.searchParams.get("code_challenge_method")).toBe("s256");
  expect(sessionCookies(r)).toHaveLength(0);
  return { cookie: cookieHeader(r), challenge: url.searchParams.get("code_challenge") };
}

function complete(cookie: string, query = "code=example") {
  return finish(new NextRequest(previewOrigin + "/auth/callback?" + query, {headers: {host: headers.host, cookie}}));
}

function usePublicStudio() {
  vi.stubEnv("AFTERCUT_AUTH_PREVIEW", "public-google-v1");
  vi.stubEnv("AFTERCUT_PUBLIC_GOOGLE_PROJECT", project);
}

test("public Studio admits two independent verified Google accounts and preserves the returning identity", async () => {
  usePublicStudio();
  // These private policy values are present but are not an eligibility rule in this mode.
  const journeys = [[who, "first-reviewer"], [secondUser, "second-reviewer"], [who, "return-reviewer"]] as const;
  for (const [account, code] of journeys) {
    authFixture({ account });
    const pending = await begin();
    const result = await complete(pending.cookie, "code=" + code);
    expect(result.headers.get("location")).toBe("/studio");
    expect(result.headers.get("cache-control")).toContain("no-store");
    const stored = sessionCookies(result);
    expect(stored.length).toBeGreaterThan(0);
    expect(stored.every(c => c.httpOnly && c.sameSite === "lax")).toBe(true);
    const raw = stored.map(c => c.value).join("");
    expect(raw).toMatch(/^base64-/);
    const payload = Buffer.from(raw.slice("base64-".length), "base64url").toString("utf8");
    expect(JSON.parse(payload).user.id).toBe(account.id);
    expect(payload).not.toContain(providerTokenSentinel);
    expect(payload).not.toContain(upstreamRefresh);
    expect(result.cookies.getAll().every(c => c.name.startsWith(prefix))).toBe(true);
    expect(await (await restrictedStatus(cookieHeader(result))).json()).toEqual({ signedIn: true, access: "studio", account: { name: null, avatarUrl: null } });
  }
  expect(mockPaths().filter(path => path === "/auth/v1/token")).toHaveLength(3);
  expect(mockPaths().every(path => ["/auth/v1/token", "/auth/v1/user"].includes(path))).toBe(true);
});

test.each([
  ["missing provider identity", { user: { identities: [] } }],
  ["unverified provider email", { user: { identities: [{ ...who.identities[0],
    identity_data: { sub: subject, email, email_verified: false } }] } }],
  ["malformed provider verification", { user: { identities: [{ ...who.identities[0],
    identity_data: { sub: subject, email, email_verified: "true" } }] } }],
  ["mismatched provider email", { user: { email: secondEmail } }],
  ["unconfirmed account", { user: { email_confirmed_at: undefined } }],
  ["non-Google identity", { user: { app_metadata: { provider: "email", providers: ["email"] },
    identities: [{ ...who.identities[0], provider: "email" }] } }],
  ["malformed Google identifier", { user: { identities: [{ ...who.identities[0], id: "contains whitespace",
    identity_data: { sub: "contains whitespace", email, email_verified: true } }] } }],
  ["expired signed session", { claims: { exp: now() - 1 } }],
] as const)("public Studio refuses %s without setting a login cookie", async (_case, options) => {
  usePublicStudio();
  authFixture(options);
  const r = await complete(ownerAndGuestCookies + "; " + (await begin()).cookie);
  expect(r.headers.get("location")).toBe("/login?result=sign-in-failed");
  expect(sessionCookies(r)).toHaveLength(0);
  expect(r.cookies.getAll().every(c => c.name.startsWith(prefix + "-") && c.maxAge === 0)).toBe(true);
  expect(mockPaths().filter(path => path === "/auth/v1/token")).toHaveLength(1);
  expect(mockPaths().every(path => ["/auth/v1/token", "/auth/v1/user"].includes(path))).toBe(true);
});

test("public Studio does not exchange a canceled Google authorization or write a login cookie", async () => {
  usePublicStudio();
  const r = await complete((await begin()).cookie, "error=access_denied");
  expect(r.headers.get("location")).toBe("/login?result=sign-in-failed");
  expect(sessionCookies(r)).toHaveLength(0);
  expect(http).not.toHaveBeenCalled();
});

test("narrowing to restricted Google immediately stops recognizing a public-only identity, but permits local sign-out", async () => {
  usePublicStudio();
  authFixture({ account: secondUser });
  const r = await complete((await begin()).cookie);
  expect(r.headers.get("location")).toBe("/studio");
  const cookie = ownerAndGuestCookies + "; " + cookieHeader(r);
  expect(await (await restrictedStatus(cookie)).json()).toEqual({ signedIn: true, access: "studio", account: { name: null, avatarUrl: null } });
  vi.stubEnv("AFTERCUT_AUTH_PREVIEW", "restricted-google-v1");
  const status = await restrictedStatus(cookie);
  expect(await status.json()).toEqual({ signedIn: false });
  expect(status.cookies.getAll()).toHaveLength(0);
  const result = await signout(new NextRequest(previewOrigin + "/auth/signout", { method: "POST", headers: { ...headers, cookie } }));
  expect(result.headers.get("location")).toBe("/login?result=signed-out");
  const changed = result.cookies.getAll();
  expect(changed.length).toBeGreaterThan(0);
  expect(changed.every(c => c.name.startsWith(prefix) && c.maxAge === 0)).toBe(true);
  expect(mockPaths().slice(-2)).toEqual(["/auth/v1/user", "/auth/v1/logout"]);
});

test("two independent Google journeys promote only the same verified Supabase identity", async () => {
  authFixture();
  for (const code of ["first-consent", "return-visit"]) {
    const pending = await begin();
    const stale = code === "return-visit" ? "; " + prefix + ".9=stale; aftercut-preview-auth=owner-fixture" : "";
    const result = await complete(pending.cookie + stale, "code=" + code);
    if (stale) expect(result.cookies.get(prefix + ".9")?.maxAge).toBe(0);
    expect(result.headers.get("location")).toBe("/studio");
    expect(result.headers.get("cache-control")).toContain("no-store");
    const tokens = http.mock.calls.filter(([input]) => String(input).includes("/auth/v1/token"));
    const exchange = JSON.parse(String(tokens.at(-1)?.[1]?.body));
    expect(exchange.auth_code).toBe(code);
    expect(createHash("sha256").update(exchange.code_verifier).digest("base64url")).toBe(pending.challenge);
    const values = sessionCookies(result);
    expect(values.length).toBeGreaterThan(0);
    expect(values.every(c => c.httpOnly && c.sameSite === "lax")).toBe(true);
    const joined = values.map(c => c.value).join("");
    expect(joined).toMatch(/^base64-/);
    const decoded = Buffer.from(joined.slice("base64-".length), "base64url").toString("utf8");
    expect(JSON.parse(decoded).user.id).toBe(id);
    expect(decoded).not.toContain(providerTokenSentinel);
    expect(decoded).not.toContain(upstreamRefresh);
    expect(result.cookies.getAll().some(c => c.name.startsWith("aftercut-preview-auth"))).toBe(false);
  }
  expect(http.mock.calls.some(([input]) => new URL(String(input)).pathname === "/auth/v1/user")).toBe(true);
});

test.each(["restricted", "public"])("an ordinary %s session cannot access owner, MFA, BYOK, or cloud actions", async mode => {
  if (mode === "public") usePublicStudio();
  vi.stubEnv("AFTERCUT_GUEST_IMPORT_PREVIEW", "reviewed-copy-v1");
  authFixture({ account: mode === "public" ? secondUser : who });
  const r = await complete((await begin()).cookie);
  expect(r.headers.get("location")).toBe("/studio");
  const cookie = cookieHeader(r);
  const resource = (path: string, method = "GET") => new NextRequest(previewOrigin + path, {
    method, headers: { ...headers, cookie },
  });
  const calls = http.mock.calls.length;
  expect(getPreviewAuth()).toBeNull();
  expect((await profile(resource("/api/profile"))).status).toBe(404);
  const mfa = await ownerMfa(resource("/auth/mfa", "POST"));
  expect(mfa.status).toBe(403);
  expect(await mfa.json()).toMatchObject({ state: "closed" });
  expect(await (await projects(resource("/api/projects"))).json()).toMatchObject({
    available: false, importAvailable: false, projects: [] });
  expect(await (await credentials(resource("/api/credentials"))).json()).toMatchObject({
    configured: false, credentials: [] });
  expect(await (await importStatus(resource("/api/import"))).json()).toMatchObject({ available: false });
  expect(await (await importGuest(resource("/api/import", "POST"))).json()).toMatchObject({ ok: false, code: "UNAVAILABLE" });
  expect(await (await generation(resource("/api/generate"))).json()).toMatchObject({state: "closed"});
  const run = await generate(resource("/api/generate", "POST"));
  expect(run.status).toBe(403);
  expect(await run.json()).toMatchObject({ ok: false, code: "UNAVAILABLE", retryable: false });
  const discover = await discoverModels(resource("/api/generate/models", "POST"));
  expect(discover.status).toBe(403);
  expect(await discover.json()).toEqual({ schemaVersion: 1, state: "unavailable", candidates: null });
  expect(http).toHaveBeenCalledTimes(calls);
});

test("user cancellation never exchanges a code or sets a browser session", async () => {
  const r = await complete((await begin()).cookie, "error=access_denied");
  expect(r.headers.get("location")).toBe("/login?result=sign-in-failed");
  expect(sessionCookies(r)).toHaveLength(0);
  expect(http).not.toHaveBeenCalled();
});

test.each([
  ["provider cancellation", "error=access_denied"],
  ["missing return code", ""],
  ["repeated return code", "code=first&code=second"],
  ["unexpected callback parameter", "code=first&unexpected=value"],
  ["ill-formed return code", "code=contains%20space"],
])("%s clears only verifier cookies and preserves an already signed-in browser", async (_case, query) => {
  authFixture();
  const established = await complete((await begin()).cookie);
  expect(established.headers.get("location")).toBe("/studio");
  const active = ownerAndGuestCookies + "; " + cookieHeader(established);
  const pending = await begin();
  const calls = http.mock.calls.length;
  const r = await complete(active + "; " + pending.cookie, query);
  expect(r.headers.get("location")).toBe("/login?result=sign-in-failed");
  expect(r.headers.get("cache-control")).toContain("no-store");
  const changes = r.cookies.getAll();
  expect(changes.length).toBeGreaterThan(0);
  expect(changes.every(c => c.name.startsWith(prefix + "-") && c.name.includes("code-verifier") && c.maxAge === 0)).toBe(true);
  expect(http).toHaveBeenCalledTimes(calls);
  const status = await restrictedStatus(active);
  expect(await status.json()).toEqual({ signedIn: true, access: "studio", account: { name: null, avatarUrl: null } });
  expect(mockPaths().slice(calls)).toEqual(["/auth/v1/user"]);
});

test("a provider exchange error does not promote or unset the existing browser session", async () => {
  authFixture();
  const established = await complete((await begin()).cookie);
  expect(established.headers.get("location")).toBe("/studio");
  const active = ownerAndGuestCookies + "; " + cookieHeader(established);
  const pending = await begin();
  const calls = http.mock.calls.length;
  http.mockResolvedValueOnce(Response.json({ code: "bad_code_verifier", message: "Synthetic exchange failure" }, { status: 400 }));
  const result = await complete(active + "; " + pending.cookie);
  expect(result.headers.get("location")).toBe("/login?result=sign-in-failed");
  expect(mockPaths().slice(calls)).toEqual(["/auth/v1/token"]);
  const changes = result.cookies.getAll();
  expect(changes.length).toBeGreaterThan(0);
  expect(changes.every(c => c.name.startsWith(prefix + "-") && c.name.includes("code-verifier") && c.maxAge === 0)).toBe(true);
  expect(await (await restrictedStatus(active)).json()).toEqual({ signedIn: true, access: "studio", account: { name: null, avatarUrl: null } });
});

test("session status refuses malformed browser storage without contacting the upstream", async () => {
  const cookie = ownerAndGuestCookies + "; " + prefix + "=not-a-session";
  const response = await restrictedStatus(cookie);
  expect(await response.json()).toEqual({ signedIn: false });
  expect(response.headers.get("cache-control")).toContain("no-store");
  expect(response.cookies.getAll()).toHaveLength(0);
  expect(http).not.toHaveBeenCalled();
});

test("session status refuses the same established cookie after upstream session revocation", async () => {
  authFixture();
  const established = await complete((await begin()).cookie);
  expect(established.headers.get("location")).toBe("/studio");
  const active = ownerAndGuestCookies + "; " + cookieHeader(established);
  const calls = http.mock.calls.length;
  http.mockResolvedValueOnce(Response.json({ code: "session_not_found", message: "Synthetic revoked session" }, { status: 403 }));
  const response = await restrictedStatus(active);
  expect(await response.json()).toEqual({ signedIn: false });
  expect(response.headers.get("cache-control")).toContain("no-store");
  expect(response.cookies.getAll().every(c => c.name.startsWith(prefix) && c.maxAge === 0)).toBe(true);
  expect(mockPaths().slice(calls)).toEqual(["/auth/v1/user"]);
});

test("a neighboring origin cannot initiate restricted Google authentication", async () => {
  const result = await start(new NextRequest(previewOrigin + "/auth/google", {
    method: "POST", headers: { ...headers, origin: "http://localhost:3003" },
  }));
  expect(result.status).toBe(404);
  expect(result.cookies.getAll()).toHaveLength(0);
  expect(http).not.toHaveBeenCalled();
});

test.each([
  { user: { is_anonymous: true } },
  { user: { email_confirmed_at: undefined } },
  { user: { email: "other@example.invalid" } },
  { user: { identities: [{ ...who.identities[0], identity_data: {sub: subject, email, email_verified: false} }] } },
  { user: { app_metadata: { provider: "google", providers: ["google", "email"] } } },
  { exchangeUser: { id: sid } },
  { claims: { iss: "https://other.invalid/auth/v1" } },
  { claims: { sub: sid } },
])("a mismatched or unconfirmed account returns to login without promoting a session", async options => {
  authFixture(options);
  const r = await complete((await begin()).cookie);
  expect(r.headers.get("location")).toBe("/login?result=sign-in-failed");
  expect(sessionCookies(r)).toHaveLength(0);
  expect(r.cookies.getAll().some(c => c.name.startsWith("aftercut-preview-auth"))).toBe(false);
});

test.each([
  ["AFTERCUT_RESTRICTED_GOOGLE_SUBJECT", ""],
  ["AFTERCUT_RESTRICTED_GOOGLE_EMAIL", ""],
  ["AFTERCUT_RESTRICTED_GOOGLE_PROJECT", "https://other.invalid"],
  ["AFTERCUT_AUTH_EMAIL", "on"],
  ["NODE_ENV", "production"],
])("common start stays closed for an incomplete or out-of-scope %s", async (key, value) => {
  vi.stubEnv(key, value);
  const r = await start(new NextRequest(previewOrigin + "/auth/google", {method: "POST", headers}));
  expect(r.status).toBe(404);
  expect(http).not.toHaveBeenCalled();
});

test("Studio-only identity status revalidates the user, and sign-out preserves unrelated cookies", async () => {
  authFixture();
  const r = await complete((await begin()).cookie);
  expect(r.headers.get("location")).toBe("/studio");
  const header = "aftercut-preview-auth=owner-fixture; guest-choice=keep; " + cookieHeader(r);
  const result = await sessionStatus(new NextRequest(previewOrigin + "/auth/session-status", {
    headers: { host: headers.host, "sec-fetch-site": "same-origin", cookie: header },
  }));
  expect(await result.json()).toEqual({ signedIn: true, access: "studio", account: { name: null, avatarUrl: null } });
  expect(result.headers.get("cache-control")).toContain("no-store");

  const signedOut = await signout(new NextRequest(previewOrigin + "/auth/signout", {
    method: "POST", headers: { ...headers, cookie: header },
  }));
  expect(signedOut.headers.get("location")).toBe("/login?result=signed-out");
  const changed = signedOut.cookies.getAll();
  expect(changed.length).toBeGreaterThan(0);
  expect(changed.every(c => c.name.startsWith(prefix) && c.maxAge === 0)).toBe(true);
  const calls = http.mock.calls.length;
  const noRestrictedSession = await sessionStatus(new NextRequest(previewOrigin + "/auth/session-status", {
    headers: { host: headers.host, "sec-fetch-site": "same-origin", cookie: "guest-choice=keep; aftercut-preview-auth=owner-fixture" },
  }));
  expect(await noRestrictedSession.json()).toEqual({ signedIn: false });
  expect(http).toHaveBeenCalledTimes(calls);
});

test("a callback without the restricted verifier does not exchange or disturb an existing owner session", async () => {
  const r = await complete("aftercut-preview-auth=owner-fixture; aftercut-preview-auth-code-verifier=other; guest-choice=keep");
  expect(r.headers.get("location")).toBe("/login?result=sign-in-failed");
  expect(r.cookies.getAll()).toHaveLength(0);
  expect(http).not.toHaveBeenCalled();
});
