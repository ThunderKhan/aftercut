import { NextRequest, type NextResponse } from "next/server";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { POST } from "@/app/auth/password/route";
import { previewOrigin } from "@/server/auth/config";

vi.mock("server-only", () => ({}));
const signUp = vi.fn();
const signInWithPassword = vi.fn();
const applySession = vi.fn((response: NextResponse) => response);
vi.mock("@/server/auth/session", () => ({
  isolatedSignupSession: () => ({ client: { auth: { signUp, signInWithPassword } }, applySession }),
}));

const project = "https://" + "a".repeat(20) + ".supabase.co";
const email = "owner@example.invalid";
const login = { mode: "login", email, password: "x".repeat(16) };
const signup = { ...login, mode: "signup", firstName: " Rae ", lastName: "Lee" };

function submit(fields: Record<string, string> = login, origin: string = previewOrigin) {
  return POST(new NextRequest(previewOrigin + "/auth/password", {
    method: "POST", body: new URLSearchParams(fields).toString(),
    headers: {
      origin, host: "localhost:3002", "sec-fetch-site": "same-origin",
      "content-type": "application/x-www-form-urlencoded",
    },
  }));
}

beforeEach(() => {
  for (const [key, value] of Object.entries({
    NODE_ENV: "development", AFTERCUT_AUTH_ORIGIN: previewOrigin, AFTERCUT_AUTH_PREVIEW: "local",
    AFTERCUT_AUTH_EMAIL: "on", AFTERCUT_AUTH_EMAIL_RECIPIENT: email, AFTERCUT_AUTH_GOOGLE: "off",
    NEXT_PUBLIC_SUPABASE_URL: project, NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: "sb_publishable_" + "x".repeat(24),
    AFTERCUT_PASSWORD_AUTH_PROJECT: project, AFTERCUT_PASSWORD_AUTH_PREVIEW: "approved-email-only-v1",
    AFTERCUT_GOOGLE_SIGNUP_PROJECT: "",
  })) vi.stubEnv(key, value);
});

afterEach(() => {
  vi.clearAllMocks();
  vi.unstubAllEnvs();
});

test.each([
  ["NODE_ENV", "production"], ["AFTERCUT_PASSWORD_AUTH_PREVIEW", "off"],
  ["AFTERCUT_PASSWORD_AUTH_PROJECT", ""], ["AFTERCUT_GOOGLE_SIGNUP_PROJECT", project],
  ["AFTERCUT_AUTH_GOOGLE", "on"], ["AFTERCUT_AUTH_EMAIL_RECIPIENT", ""],
])("passwords stay closed with unqualified %s", async (key, value) => {
  vi.stubEnv(key, value);
  expect((await submit()).status).toBe(404);
  expect((await submit(signup)).status).toBe(404);
  expect(signUp).not.toHaveBeenCalled();
  expect(signInWithPassword).not.toHaveBeenCalled();
});

test("rejects foreign origins, other recipients and invalid names before contacting auth", async () => {
  expect((await submit(login, "https://example.invalid")).status).toBe(404);
  await submit({ ...login, email: "other@example.invalid" });
  await submit({ ...signup, firstName: " " });
  expect(signUp).not.toHaveBeenCalled();
  expect(signInWithPassword).not.toHaveBeenCalled();
});

test("registration passes display names and binds confirmation to this browser without signing in", async () => {
  signUp.mockResolvedValueOnce({ error: null });
  const response = await submit(signup);
  const challenge = response.cookies.get("aftercut-preview-email-request");
  expect(challenge?.httpOnly).toBe(true);
  expect(signUp).toHaveBeenCalledWith({
    email, password: login.password,
    options: {
      data: { given_name: "Rae", family_name: "Lee" },
      emailRedirectTo: previewOrigin + "/auth/confirm?challenge=" + challenge?.value,
    },
  });
  expect(response.headers.get("location")).toBe("/login?result=confirm-email");
  expect(applySession).not.toHaveBeenCalled();
});

test("only the approved, confirmed email identity can receive a session", async () => {
  const user = { id: "owner", email, is_anonymous: false, email_confirmed_at: "2026-01-01",
    identities: [{ provider: "email" }] };
  for (const identity of [{ ...user, email_confirmed_at: null }, { ...user, email: "other@example.invalid" }, user]) {
    signInWithPassword.mockResolvedValueOnce({ data: { session: { user: identity }, user: identity }, error: null });
    const response = await submit();
    expect(response.headers.get("location")).toBe(identity === user ? "/studio" : "/login?result=sign-in-failed");
  }
  expect(applySession).toHaveBeenCalledTimes(1);
});
