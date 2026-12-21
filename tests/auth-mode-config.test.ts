import { afterEach, beforeEach, expect, test, vi } from "vitest";

import { getStudioGoogleAuth, getPasswordAuth, getPreviewAuth, getPublicGoogleAuth, getRestrictedGoogleAuth, previewOrigin } from "@/server/auth/config";

vi.mock("server-only", () => ({}));

const project = "https://" + "m".repeat(20) + ".supabase.co";
const restricted = "restricted-google-v1";

beforeEach(() => {
  for (const [key, value] of Object.entries({
    NODE_ENV: "development", AFTERCUT_AUTH_PREVIEW: restricted, AFTERCUT_AUTH_GOOGLE: "on",
    AFTERCUT_AUTH_EMAIL: "off", AFTERCUT_AUTH_ORIGIN: previewOrigin, NEXT_PUBLIC_SUPABASE_URL: project,
    NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: "sb_publishable_" + "p".repeat(24),
    AFTERCUT_RESTRICTED_GOOGLE_PROJECT: project, AFTERCUT_RESTRICTED_GOOGLE_SUBJECT: "1".repeat(21),
    AFTERCUT_RESTRICTED_GOOGLE_EMAIL: " Reviewer@example.invalid ",
    AFTERCUT_PASSWORD_AUTH_PREVIEW: "approved-email-only-v1", AFTERCUT_PASSWORD_AUTH_PROJECT: project,
  })) vi.stubEnv(key, value);
});
afterEach(() => vi.unstubAllEnvs());

test("the restricted connection cannot enable owner or password settings", () => {
  expect(getRestrictedGoogleAuth()).toMatchObject({ origin: previewOrigin, supabaseUrl: project,
    google: true, emailRecipient: undefined, restricted: { email: "reviewer@example.invalid" } });
  expect(getPreviewAuth()).toBeNull();
  expect(getPasswordAuth()).toBeNull();
  expect(getPublicGoogleAuth()).toBeNull();
  vi.stubEnv("AFTERCUT_AUTH_PREVIEW", "local");
  expect(getPreviewAuth()).toMatchObject({ origin: previewOrigin, supabaseUrl: project, google: true });
  expect(getRestrictedGoogleAuth()).toBeNull();
  expect(getPasswordAuth()).toBeNull();
  expect(getPublicGoogleAuth()).toBeNull();
});

test.each([
  ["NODE_ENV", "production"], ["AFTERCUT_AUTH_ORIGIN", "http://127.0.0.1:3002"],
  ["NEXT_PUBLIC_SUPABASE_URL", project + "/"], ["NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY", "bad-key"],
])("all preview modes stay closed with invalid %s", (key, value) => {
  vi.stubEnv(key, value);
  expect(getRestrictedGoogleAuth()).toBeNull();
  vi.stubEnv("AFTERCUT_AUTH_PREVIEW", "local");
  expect(getPreviewAuth()).toBeNull();
  vi.stubEnv("AFTERCUT_AUTH_PREVIEW", "public-google-v1");
  vi.stubEnv("AFTERCUT_PUBLIC_GOOGLE_PROJECT", project);
  expect(getPublicGoogleAuth()).toBeNull();
});

test.each([
  ["AFTERCUT_RESTRICTED_GOOGLE_PROJECT", project + "/"], ["AFTERCUT_RESTRICTED_GOOGLE_SUBJECT", "unknown"],
  ["AFTERCUT_RESTRICTED_GOOGLE_EMAIL", ""], ["AFTERCUT_AUTH_EMAIL", "on"], ["AFTERCUT_AUTH_GOOGLE", "off"],
])("restricted mode does not fall back to owner login with invalid %s", (key, value) => {
  vi.stubEnv(key, value);
  expect(getRestrictedGoogleAuth()).toBeNull();
  expect(getPreviewAuth()).toBeNull();
});

test("public Google mode does not need a restricted identity or permit owner/password auth", () => {
  vi.stubEnv("AFTERCUT_AUTH_PREVIEW", "public-google-v1");
  vi.stubEnv("AFTERCUT_PUBLIC_GOOGLE_PROJECT", project);
  for (const key of ["AFTERCUT_RESTRICTED_GOOGLE_SUBJECT", "AFTERCUT_RESTRICTED_GOOGLE_EMAIL", "AFTERCUT_RESTRICTED_GOOGLE_PROJECT"]) {
    vi.stubEnv(key, "");
  }
  expect(getPublicGoogleAuth()).toMatchObject({ origin: previewOrigin, supabaseUrl: project, google: true, emailRecipient: undefined });
  expect(getPreviewAuth()).toBeNull();
  expect(getRestrictedGoogleAuth()).toBeNull();
  expect(getPasswordAuth()).toBeNull();
});

test.each([
  ["AFTERCUT_AUTH_PREVIEW", ""], ["AFTERCUT_AUTH_PREVIEW", "off"],
  ["AFTERCUT_PUBLIC_GOOGLE_PROJECT", ""], ["AFTERCUT_PUBLIC_GOOGLE_PROJECT", "https://" + "n".repeat(20) + ".supabase.co"],
  ["AFTERCUT_AUTH_GOOGLE", "off"], ["AFTERCUT_AUTH_EMAIL", "on"],
])("public Google never activates or falls back with invalid %s=%s", (key, value) => {
  vi.stubEnv("AFTERCUT_AUTH_PREVIEW", "public-google-v1");
  vi.stubEnv("AFTERCUT_PUBLIC_GOOGLE_PROJECT", project);
  vi.stubEnv(key, value);
  expect(getPublicGoogleAuth()).toBeNull();
  expect(getPreviewAuth()).toBeNull();
  expect(getRestrictedGoogleAuth()).toBeNull();
  expect(getPasswordAuth()).toBeNull();
});

test("only the production Studio origin can enroll public accounts on Vercel", () => {
  const origin = "https://tryaftercut.vercel.app";
  vi.stubEnv("NODE_ENV", "production");
  vi.stubEnv("VERCEL_ENV", "production");
  vi.stubEnv("AFTERCUT_AUTH_ORIGIN", origin);
  vi.stubEnv("AFTERCUT_AUTH_PREVIEW", "public-google-password-v1");
  vi.stubEnv("AFTERCUT_AUTH_EMAIL", "on");
  vi.stubEnv("AFTERCUT_PUBLIC_GOOGLE_PASSWORD_PROJECT", project);
  expect(getStudioGoogleAuth()).toMatchObject({ origin, publicPassword: true });
  expect(getPreviewAuth()).toBeNull();
  expect(getRestrictedGoogleAuth()).toBeNull();
  vi.stubEnv("VERCEL_ENV", "preview");
  expect(getStudioGoogleAuth()).toBeNull();
  vi.stubEnv("VERCEL_ENV", "production");
  vi.stubEnv("AFTERCUT_AUTH_ORIGIN", origin + ".example.org");
  expect(getStudioGoogleAuth()).toBeNull();
  vi.stubEnv("AFTERCUT_AUTH_ORIGIN", origin);
  vi.stubEnv("AFTERCUT_PUBLIC_GOOGLE_PASSWORD_PROJECT", "");
  expect(getStudioGoogleAuth()).toBeNull();
});
