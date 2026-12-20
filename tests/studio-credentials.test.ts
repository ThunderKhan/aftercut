import { createHash } from "node:crypto";
import { NextRequest, type NextResponse } from "next/server";
import { afterEach, beforeEach, expect, test, vi } from "vitest";

import { GET as callback } from "@/app/auth/studio-credentials/confirm/route";
import { POST as credentials } from "@/app/auth/studio-credentials/route";
import { POST as login } from "@/app/auth/studio-password/route";

vi.mock("server-only", () => ({}));
const network = vi.fn<typeof fetch>();
const origin = "http://localhost:3002";
const credentialsPath = "/auth/studio-credentials";
const callbackPath = credentialsPath + "/confirm";
const project = "https://" + "a".repeat(20) + ".supabase.co";
const first = "native@example.invalid";
const second = "verified-new@example.invalid";
const oldValue = "example-old";
const newValue = "example-new!";
const person = "00000000-0000-4000-8000-000000000101";
const tokenId = "00000000-0000-4000-8000-000000000102";
const googleId = "1000234";
const ordinary = "aftercut-restricted-google";
const scoped = "aftercut-native-security";
const headers = {
  host: "localhost:3002", origin, "sec-fetch-site": "same-origin", "content-type": "application/x-www-form-urlencoded",
};

beforeEach(() => {
  vi.stubGlobal("fetch", network);
  for (const [key, value] of Object.entries({
    NODE_ENV: "development", AFTERCUT_AUTH_PREVIEW: "public-google-password-v1", AFTERCUT_AUTH_ORIGIN: origin,
    AFTERCUT_AUTH_GOOGLE: "on", AFTERCUT_AUTH_EMAIL: "on", NEXT_PUBLIC_SUPABASE_URL: project,
    NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: "sb_publishable_" + "x".repeat(24),
    AFTERCUT_PUBLIC_GOOGLE_PASSWORD_PROJECT: project, AFTERCUT_STUDIO_CREDENTIALS_PREVIEW: "verified-native-v1",
  })) vi.stubEnv(key, value);
});
afterEach(() => { network.mockReset(); vi.unstubAllEnvs(); vi.unstubAllGlobals(); });

function fixture(options: { linked?: boolean; wrongAmr?: boolean } = {}) {
  let email = first;
  let secret = oldValue;
  let stagedEmail = "";
  let challenge = "";
  let consumed = false;
  const puts: Record<string, string>[] = [];
  const calls: string[] = [];
  const user = () => {
    const core = { sub: person, email, email_verified: true };
    const native = { id: person, user_id: person, provider: "email", identity_data: core };
    const google = { id: googleId, user_id: person, provider: "google",
      identity_data: { ...core, sub: googleId } };
    return {
      id: person, email, aud: "authenticated", role: "authenticated", is_anonymous: false,
      confirmed_at: "2026-12-01T00:00:00Z", email_confirmed_at: "2026-12-01T00:00:00Z",
      app_metadata: { provider: "email", providers: options.linked ? ["email", "google"] : ["email"] },
      user_metadata: {}, identities: options.linked ? [native, google] : [native],
    };
  };
  const failure = (status = 400) => Response.json({ message: "Synthetic refusal" }, { status });
  function token(method: string) {
    const now = Math.floor(Date.now() / 1000);
    const enc = (part: unknown) => Buffer.from(JSON.stringify(part)).toString("base64url");
    const access = [enc({ alg: "HS256", typ: "JWT" }), enc({
      iss: project + "/auth/v1", sub: person, session_id: tokenId, role: "authenticated", aud: "authenticated",
      aal: "aal1", is_anonymous: false, exp: now + 3000, iat: now, amr: [{ method, timestamp: now }],
    }), enc({ mock: true })].join(".");
    return Response.json({ access_token: access, refresh_token: "mock-refresh", expires_in: 3000,
      token_type: "bearer", user: user() });
  }
  network.mockImplementation(async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : input);
    if (url.origin !== project) throw new Error("Nonfixture network denied.");
    calls.push(url.pathname + url.search);
    const body = typeof init?.body === "string" ? JSON.parse(init.body) : {};
    if (url.pathname === "/auth/v1/token") {
      if (url.searchParams.get("grant_type") === "password") {
        return body.email === email && body.password === secret ? token("password") : failure();
      }
      if (url.searchParams.get("grant_type") !== "pkce" || !challenge || consumed || body.auth_code !== "fixture-code" ||
          createHash("sha256").update(body.code_verifier).digest("base64url") !== challenge) return failure();
      consumed = true;
      if (stagedEmail) email = stagedEmail;
      return token(options.wrongAmr ? "recovery" : "email_change");
    }
    if (url.pathname === "/auth/v1/user") {
      if (init?.method === "PUT") {
        puts.push(body);
        if (body.email) {
          expect(url.searchParams.get("redirect_to")).toBe(origin + callbackPath);
          expect(body.code_challenge_method).toBe("s256");
          stagedEmail = body.email;
          challenge = body.code_challenge;
        }
        if (body.password) secret = body.password;
      }
      return Response.json(user());
    }
    if (url.pathname === "/auth/v1/logout") return new Response(null, { status: 204 });
    throw new Error("Unexpected fixture path.");
  });
  return { calls, puts, email: () => email, value: () => secret };
}

function post(fn: typeof credentials, path: string, fields: Record<string, string>, cookie = "") {
  return fn(new NextRequest(origin + path, { method: "POST", headers: { ...headers, cookie },
    body: new URLSearchParams(fields) }));
}
function confirm(cookie: string, query = "code=fixture-code") {
  return callback(new NextRequest(origin + callbackPath + "?" + query, { headers: { ...headers, cookie } }));
}
function cookie(response: NextResponse) {
  return response.cookies.getAll().filter(entry => entry.value).map(entry => entry.name + "=" + entry.value).join("; ");
}
const signIn = (password = oldValue, email = first) => post(login, "/auth/studio-password", { mode: "login", email, password });
const changeEmail = { action: "change-email", email: second, currentPassword: oldValue };
const changePassword = { action: "change-password", currentPassword: oldValue, password: newValue, confirm: newValue };

test("authenticated password change freshly checks the current password and requires new sign-in", async () => {
  const state = fixture();
  const account = cookie(await signIn());
  expect(account).toContain(ordinary);
  const bad = await post(credentials, credentialsPath, { ...changePassword, currentPassword: "wrong" }, account);
  expect(bad.headers.get("location")).toContain("unconfirmed");
  expect(state.puts).toHaveLength(0);
  const updated = await post(credentials, credentialsPath, changePassword, account);
  expect(updated.headers.get("location")).toBe("/studio/security?result=password-updated");
  expect(cookie(updated)).toBe("");
  expect(state.puts).toHaveLength(1);
  expect(state.puts[0]).toMatchObject({ current_password: oldValue, password: newValue });
  expect((await signIn()).headers.get("location")).toBe("/login?result=sign-in-failed");
  expect((await signIn(newValue)).headers.get("location")).toBe("/studio");
});

test("a native email update is not recognized after only one mailbox confirmation", async () => {
  const state = fixture();
  const account = cookie(await signIn());
  const request = await post(credentials, credentialsPath, changeEmail, account);
  const pending = cookie(request);
  expect(pending).toMatch(new RegExp("^" + scoped + "="));
  expect(request.headers.get("location")).toBe("/studio/security?result=email-requested");
  expect(state.email()).toBe(first);
  const firstClick = await confirm(pending, "message=one-confirmation");
  expect(firstClick.headers.get("location")).toBe("/studio/security?result=email-requested");
  expect(state.email()).toBe(first);
  expect(state.calls.filter(call => call.includes("grant_type=pkce"))).toHaveLength(0);
  const finalClick = await confirm(pending);
  expect(finalClick.headers.get("location")).toBe("/studio/security?result=email-updated");
  expect(cookie(finalClick)).toBe("");
  expect(state.email()).toBe(second);
  expect((await signIn(oldValue, second)).headers.get("location")).toBe("/studio");
});

test("email change does not alter an account linked to Google", async () => {
  const state = fixture({ linked: true });
  const account = cookie(await signIn());
  expect(account).toContain(ordinary);
  expect((await post(credentials, credentialsPath, changeEmail, account)).headers.get("location")).toContain("unconfirmed");
  expect(state.puts).toHaveLength(0);
});

test("wrong-browser, replayed and unrelated proof cannot complete a local email change", async () => {
  const state = fixture({ wrongAmr: true });
  const account = cookie(await signIn());
  const request = await post(credentials, credentialsPath, changeEmail, account);
  const pending = cookie(request);
  const otherBrowser = await confirm("");
  expect(otherBrowser.headers.get("location")).toContain("unconfirmed");
  expect(state.calls.filter(call => call.includes("grant_type=pkce"))).toHaveLength(0);
  const rejected = await confirm(pending);
  expect(rejected.headers.get("location")).toContain("unconfirmed");
  expect(cookie(rejected)).toBe("");
  const replay = await confirm(pending);
  expect(replay.headers.get("location")).toContain("unconfirmed");
  expect(state.calls.filter(call => call.includes("grant_type=pkce"))).toHaveLength(1);
});

test("signed-out, unqualified and invalid request bodies never change credentials", async () => {
  const state = fixture();
  expect((await post(credentials, credentialsPath, changePassword)).headers.get("location")).toContain("unconfirmed");
  const account = cookie(await signIn());
  const long = "🔒".repeat(19);
  const invalid = await post(credentials, credentialsPath, { ...changePassword, password: long, confirm: long }, account);
  expect(invalid.headers.get("location")).toContain("unconfirmed");
  vi.stubEnv("AFTERCUT_STUDIO_CREDENTIALS_PREVIEW", "");
  expect((await post(credentials, credentialsPath, changePassword, account)).status).toBe(404);
  expect(state.puts).toHaveLength(0);
});
