import { afterEach, beforeEach, expect, test, vi } from "vitest";

import { getPasswordAuth, getPreviewAuth, getRestrictedGoogleAuth, previewOrigin } from "@/server/auth/config";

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
  vi.stubEnv("AFTERCUT_AUTH_PREVIEW", "local");
  expect(getPreviewAuth()).toMatchObject({ origin: previewOrigin, supabaseUrl: project, google: true });
  expect(getRestrictedGoogleAuth()).toBeNull();
  expect(getPasswordAuth()).toBeNull();
});

test.each([
  ["NODE_ENV", "production"], ["AFTERCUT_AUTH_ORIGIN", "http://127.0.0.1:3002"],
  ["NEXT_PUBLIC_SUPABASE_URL", project + "/"], ["NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY", "bad-key"],
])("both modes stay closed with invalid %s", (key, value) => {
  vi.stubEnv(key, value);
  expect(getRestrictedGoogleAuth()).toBeNull();
  vi.stubEnv("AFTERCUT_AUTH_PREVIEW", "local");
  expect(getPreviewAuth()).toBeNull();
});

test.each([
  ["AFTERCUT_RESTRICTED_GOOGLE_PROJECT", project + "/"], ["AFTERCUT_RESTRICTED_GOOGLE_SUBJECT", "unknown"],
  ["AFTERCUT_RESTRICTED_GOOGLE_EMAIL", ""], ["AFTERCUT_AUTH_EMAIL", "on"], ["AFTERCUT_AUTH_GOOGLE", "off"],
])("restricted mode does not fall back to owner login with invalid %s", (key, value) => {
  vi.stubEnv(key, value);
  expect(getRestrictedGoogleAuth()).toBeNull();
  expect(getPreviewAuth()).toBeNull();
});
