// Real pinned SDK; synthetic network responses only. No email or live service.
import { createHash } from "node:crypto";
import { NextRequest, type NextResponse } from "next/server";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { GET as confirm, POST as submit } from "@/app/auth/studio-password/route";
import { POST as startGoogle } from "@/app/auth/google/route";
import { GET as finishGoogle } from "@/app/auth/callback/route";
import { GET as status } from "@/app/auth/session-status/route";
import { POST as signout } from "@/app/auth/signout/route";
import { GET as profile } from "@/app/api/profile/route";
import { GET as projects } from "@/app/api/projects/route";
import { GET as credentials } from "@/app/api/credentials/route";
import { GET as generation } from "@/app/api/generate/route";
import { getPreviewAuth, previewOrigin as origin } from "@/server/auth/config";

vi.mock("server-only", () => ({}));
const http = vi.fn<typeof fetch>();
const project = "https://" + "a".repeat(20) + ".supabase.co";
const path = "/auth/studio-password";
const id = "00000000-0000-4000-8000-000000000001";
const second = "00000000-0000-4000-8000-000000000002";
const sid = "00000000-0000-4000-8000-000000000003";
const email = "reviewer@example.invalid";
const sample = ["synthetic", "local", "fixture"].join("-");
const upstream = ["fixture", "external", "token"].join("-");
const hdr = { host: "localhost:3002", origin, "sec-fetch-site": "same-origin" };
const existingCookies = "aftercut-preview-auth=owner-fixture; guest-choice=keep";

function account(address = email, uuid = id, linked = false) {
  const names = linked ? ["email", "google"] : ["email"];
  return { id: uuid, email: address, aud: "authenticated", role: "authenticated", is_anonymous: false,
    confirmed_at: "2026-12-01T12:00:00Z", email_confirmed_at: "2026-12-01T12:00:00Z",
    app_metadata: { provider: "email", providers: names },
    identities: [
      { id: uuid, user_id: uuid, provider: "email", identity_data: { sub: uuid, email: address, email_verified: true } },
      ...linked ? [{ id: "TestGoogleSubject", user_id: uuid, provider: "google",
        identity_data: { sub: "TestGoogleSubject", email: address, email_verified: true } }] : [],
    ],
  };
}

beforeEach(() => {
  vi.stubGlobal("fetch", http);
  for (const [key, value] of Object.entries({ NODE_ENV: "development", AFTERCUT_AUTH_ORIGIN: origin,
    AFTERCUT_AUTH_PREVIEW: "public-google-password-v1", AFTERCUT_AUTH_GOOGLE: "on", AFTERCUT_AUTH_EMAIL: "on",
    AFTERCUT_PUBLIC_GOOGLE_PASSWORD_PROJECT: project, NEXT_PUBLIC_SUPABASE_URL: project,
    NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: "sb_publishable_" + "x".repeat(24) })) vi.stubEnv(key, value);
});
afterEach(() => { http.mockReset(); vi.unstubAllGlobals(); vi.unstubAllEnvs(); });

function fixture(o: { user?: ReturnType<typeof account>; method?: string; claims?: object; fail?: "http" | "network" |
  "auto-confirm" | "obfuscated" | "expired"; expectedPassword?: string } = {}) {
  const user = o.user ?? account();
  const now = Math.floor(Date.now() / 1000);
  const b64 = (value: object) => Buffer.from(JSON.stringify(value)).toString("base64url");
  const token = [b64({ alg: "HS256", typ: "JWT" }), b64({ iss: project + "/auth/v1", sub: user.id,
    session_id: sid, role: "authenticated", aud: "authenticated", aal: "aal1", is_anonymous: false,
    exp: now + 3600, iat: now, amr: [{ method: o.method ?? "email/signup", timestamp: now }], ...o.claims }),
    b64({ synthetic: true })].join(".");
  const session = { access_token: token, refresh_token: "local-fixture", expires_in: 3600, token_type: "bearer",
    provider_token: upstream, user };
  let consumed = false;
  let challenge: string | undefined;
  const calls: { url: URL; body: Record<string, string> }[] = [];
  http.mockImplementation(async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : input);
    if (url.origin !== project || !url.pathname.startsWith("/auth/v1/")) throw new Error("Fixture only");
    const body = init?.body ? JSON.parse(String(init.body)) as Record<string, string> : {};
    calls.push({ url, body });
    if (url.pathname === "/auth/v1/signup") {
      challenge = body.code_challenge;
      if (o.fail === "network") throw new Error("Synthetic network refusal");
      if (o.fail === "http") return Response.json({ msg: "Synthetic delivery error" }, { status: 422 });
      if (o.fail === "auto-confirm") return Response.json(session);
      if (o.fail === "obfuscated") return Response.json({ ...user, id: second, identities: [] });
      return Response.json(user);
    }
    if (url.pathname === "/auth/v1/token") {
      const login = url.searchParams.get("grant_type") === "password";
      const wrongVerifier = !login && challenge && createHash("sha256").update(body.code_verifier ?? "").digest("base64url") !== challenge;
      if (o.fail === "expired" || consumed || wrongVerifier ||
          (login ? body.password !== (o.expectedPassword ?? sample) : body.auth_code !== "synthetic-code")) {
        return Response.json({ msg: "Synthetic rejection" }, { status: 400 });
      }
      consumed = true;
      return Response.json(session);
    }
    if (url.pathname === "/auth/v1/user") return Response.json(user);
    if (url.pathname === "/auth/v1/logout") return new Response(null, { status: 204 });
    throw new Error("Unexpected test endpoint");
  });
  return calls;
}

const cookies = (r: NextResponse) => r.cookies.getAll().filter(c => c.value).map(c => c.name + "=" + c.value).join("; ");
const studio = (r: NextResponse) => r.cookies.getAll().filter(c => c.value &&
  /^aftercut-restricted-google(?:\.\d+)?$/.test(c.name));
const send = (mode: string, address = email, password = sample, headers = hdr) => submit(new NextRequest(origin + path, {
  method: "POST", headers: { ...headers, "content-type": "application/x-www-form-urlencoded", cookie: existingCookies },
  body: new URLSearchParams(mode === "signup"
    ? { email: address, mode, password, firstName: "Sam", lastName: "Example" }
    : { email: address, mode, password }),
}));
const finish = (cookie: string, params = "code=synthetic-code") => confirm(new NextRequest(origin + path + "?" + params, {
  headers: { host: hdr.host, cookie },
}));
const google = async () => {
  const r = await startGoogle(new NextRequest(origin + "/auth/google", { method: "POST", headers: hdr }));
  return finishGoogle(new NextRequest(origin + "/auth/callback?code=synthetic-code", {
    headers: { host: hdr.host, cookie: cookies(r) },
  }));
};

test.each([[email, id], ["another@example.invalid", second]])("email signup verifies %s before a Studio session", async (address, uuid) => {
  const calls = fixture({ user: account(address, uuid) });
  const pending = await send("signup", address);
  expect(pending.headers.get("location")).toBe("/login?result=studio-email-requested");
  expect(pending.headers.get("referrer-policy")).toBe("no-referrer");
  expect(calls[0]?.url.pathname).toBe("/auth/v1/signup");
  expect(calls[0]?.url.searchParams.get("redirect_to")).toBe(origin + path);
  expect(calls[0]?.body).toMatchObject({ email: address, password: sample, data: { given_name: "Sam", family_name: "Example" },
    code_challenge_method: "s256", code_challenge: expect.stringMatching(/^[A-Za-z0-9_-]{43}$/u) });
  expect(studio(pending)).toHaveLength(0);
  expect(pending.cookies.getAll().every(c => c.name.startsWith("aftercut-studio-email") && c.httpOnly && c.maxAge === 1200)).toBe(true);
  const response = await finish(cookies(pending));
  expect(response.headers.get("location")).toBe("/studio");
  const raw = studio(response).map(c => c.value).join("");
  const content = Buffer.from(raw.slice("base64-".length), "base64url").toString();
  expect(JSON.parse(content).user.id).toBe(uuid);
  expect(content).not.toContain(upstream);
  expect((await finish(cookies(pending))).headers.get("location")).toBe("/login?result=studio-email-invalid");
});

test.each(["http", "network", "auto-confirm", "obfuscated"] as const)(
  "signup %s has a neutral response, with no Studio cookie", async fail => {
    fixture();
    const good = await send("signup");
    fixture({ fail });
    const alternate = await send("signup");
    for (const header of ["referrer-policy", "location", "cache-control"]) expect(alternate.headers.get(header)).toBe(good.headers.get(header));
    const shape = (r: NextResponse) => r.cookies.getAll()
      .map(c => ({ httpOnly: c.httpOnly, maxAge: c.maxAge, path: c.path, bytes: c.value.length }));
    expect(shape(alternate)).toEqual(shape(good));
    expect(studio(alternate)).toHaveLength(0);
  },
);

test.each(["wrong-browser", "expired", "canceled", "multiple", "next", "magiclink", "recovery", "otp", "password", "oauth"])(
  "%s cannot finish confirmation or touch a previous Studio cookie", async kind => {
    const methods = ["magiclink", "recovery", "otp", "password", "oauth"];
    const calls = fixture({ ...(kind === "expired" ? { fail: "expired" } : {}), ...(methods.includes(kind) ? { method: kind } : {}) });
    const pending = await send("signup");
    const query = kind === "canceled" ? "error=access_denied" : kind === "multiple" ? "code=one&code=two"
      : kind === "next" ? "code=synthetic-code&next=/api/profile" : undefined;
    const response = await finish(kind === "wrong-browser" ? "" : cookies(pending) + "; aftercut-restricted-google=old", query);
    expect(response.headers.get("location")).toBe("/login?result=studio-email-invalid");
    expect(response.cookies.getAll().every(c => c.name.startsWith("aftercut-studio-email") && !c.value)).toBe(true);
    expect(calls.filter(c => c.url.pathname === "/auth/v1/token")).toHaveLength(kind === "expired" || methods.includes(kind) ? 1 : 0);
  },
);

test("return sign-in verifies native password grant and sends no email", async () => {
  const calls = fixture({ method: "password" });
  expect((await send("login")).headers.get("location")).toBe("/studio");
  expect(calls[0]?.url.searchParams.get("grant_type")).toBe("password");
  expect(calls[0]?.body).toMatchObject({ email, password: sample });
  expect(calls.map(c => c.url.pathname)).not.toContain("/auth/v1/signup");
});

test.each(["unconfirmed", "autoconfirmed-only", "wrong-address", "wrong-password", "recovery", "oauth", "foreign-role"])(
  "%s cannot become an email/password Studio session", async reason => {
    const user = account(reason === "wrong-address" ? "different@example.invalid" : email);
    if (reason === "unconfirmed") user.email_confirmed_at = "";
    const identity = user.identities[0];
    if (!identity) throw new Error("Missing test identity");
    if (reason === "autoconfirmed-only") identity.identity_data.email_verified = false;
    fixture({ user, method: ["oauth", "recovery"].includes(reason) ? reason : "password",
      claims: reason === "foreign-role" ? { role: "service_role" } : {} });
    const response = await send("login", email, reason === "wrong-password" ? "wrong" : sample);
    expect(response.headers.get("location")).toBe("/login?result=sign-in-failed");
    expect(studio(response)).toHaveLength(0);
  },
);

test("72 UTF-8 bytes preserved; 73+ bytes and short signup passwords are refused before dispatch", async () => {
  const calls = fixture();
  const bytes72 = "é".repeat(36);
  expect((await send("signup", email, bytes72)).headers.get("location")).toBe("/login?result=studio-email-requested");
  expect(calls[0]?.body.password).toBe(bytes72);
  expect((await send("signup", email, bytes72 + "a")).headers.get("location")).toBe("/signup?result=failed");
  expect((await send("signup", email, "too-short")).headers.get("location")).toBe("/signup?result=failed");
  expect((await send("login", email, "x".repeat(73))).headers.get("location")).toBe("/login?result=sign-in-failed");
  expect(calls).toHaveLength(1);
});

test.each([["same@gmail.com", true], [email, false]])("matched linked identity %s respects Google mailbox authority", async (address, allowed) => {
  const user = account(address, id, true);
  fixture({ user, method: "oauth" });
  expect((await google()).headers.get("location")).toBe(allowed ? "/studio" : "/login?result=sign-in-failed");
  fixture({ user, method: "password" });
  expect((await send("login", address)).headers.get("location")).toBe("/studio");
});

test("ordinary password account cannot use owner features; sign-out leaves guest and owner cookies alone", async () => {
  fixture({ method: "password" });
  const signed = await send("login");
  const resource = (endpoint: string) => new NextRequest(origin + endpoint, { headers: { ...hdr, cookie: cookies(signed) } });
  expect(getPreviewAuth()).toBeNull();
  expect(await (await status(resource("/auth/session-status"))).json()).toEqual({ signedIn: true, access: "studio", account: { name: null, avatarUrl: null } });
  expect((await profile(resource("/api/profile"))).status).toBe(404);
  expect(await (await projects(resource("/api/projects"))).json()).toMatchObject({ available: false, projects: [] });
  expect(await (await credentials(resource("/api/credentials"))).json()).toMatchObject({ configured: false, credentials: [] });
  expect(await (await generation(resource("/api/generate"))).json()).toMatchObject({ state: "closed" });
  const pending = await send("signup");
  const r = await signout(new NextRequest(origin + "/auth/signout", { method: "POST",
    headers: { ...hdr, cookie: [cookies(signed), cookies(pending), existingCookies].join("; ") } }));
  expect(r.headers.get("location")).toBe("/login?result=signed-out");
  expect(r.cookies.getAll().every(c => !c.value && !c.name.includes("preview-auth"))).toBe(true);
});

test.each([["NODE_ENV", "production"], ["AFTERCUT_AUTH_PREVIEW", "public-google-v1"],
  ["AFTERCUT_AUTH_EMAIL", "off"], ["AFTERCUT_PUBLIC_GOOGLE_PASSWORD_PROJECT", "https://other.invalid"]])(
  "%s=%s does not enable the password signup or confirmation", async (key, value) => {
    vi.stubEnv(key, value);
    expect((await send("signup")).status).toBe(404);
    expect((await finish("")).status).toBe(404);
    expect(http).not.toHaveBeenCalled();
  },
);

test("foreign-origin form is refused and malformed mode never dispatches", async () => {
  expect((await send("signup", email, sample, { ...hdr, origin: "https://foreign.invalid" })).status).toBe(404);
  expect((await send("invalid")).headers.get("location")).toBe("/login?result=sign-in-failed");
  expect(http).not.toHaveBeenCalled();
});
