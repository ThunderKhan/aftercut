import { createDecipheriv, createSecretKey } from "node:crypto";
import { NextRequest } from "next/server";
import { afterEach, beforeEach, expect, test, vi } from "vitest";

import { isVerifiedVaultOwner } from "@/server/auth/verified-owner";
import { sealStudioVaultCredential, studioVaultReadiness, verifyStudioVaultActor } from "@/server/credentials/studio-vault-review";

vi.mock("server-only", () => ({}));
const sdk = vi.hoisted(() => ({ getSession: vi.fn(), getUser: vi.fn(), getClaims: vi.fn() }));
vi.mock("@/server/auth/session", async original => ({
  ...(await original<typeof import("@/server/auth/session")>()),
  createRestrictedSession: () => ({ client: { auth: sdk } }),
}));

const projectUrl = "https://" + "a".repeat(20) + ".supabase.co";
const origin = "http://localhost:3002";
const accountId = "00000000-0000-4000-8000-000000000001";
const foreignId = "00000000-0000-4000-8000-000000000002";
const sessionId = "00000000-0000-4000-8000-000000000003";
const email = "tester@example.invalid";
const googleSubject = "123456789012345678901";

const user = {
  id: accountId, is_anonymous: false, confirmed_at: "fixture", email_confirmed_at: "fixture", email,
  app_metadata: { provider: "google", providers: ["google"] },
  identities: [{ id: googleSubject, provider: "google", user_id: accountId,
    identity_data: { sub: googleSubject, email, email_verified: true } }],
};

const headers = { host: "localhost:3002", origin, "sec-fetch-site": "same-origin",
  cookie: "aftercut-restricted-google=local-test-only" };
const request = (custom: Record<string, string> = {}) =>
  new NextRequest(origin + "/api/future-vault", { method: "POST", headers: { ...headers, ...custom } });

function mocks(userData: Record<string, unknown> = {}, sessionClaims: Record<string, unknown> = {}) {
  sdk.getSession.mockResolvedValue({ data: { session: { access_token: "mock" } }, error: null });
  sdk.getUser.mockResolvedValue({ data: { user: { ...user, ...userData } }, error: null });
  sdk.getClaims.mockResolvedValue({ data: { claims: {
    iss: projectUrl + "/auth/v1", sub: accountId, session_id: sessionId, exp: Math.floor(Date.now() / 1000) + 120,
    aud: "authenticated", role: "authenticated", is_anonymous: false, aal: "aal1", ...sessionClaims,
  } }, error: null });
}

beforeEach(() => {
  for (const [name, value] of Object.entries({
    NODE_ENV: "development", AFTERCUT_AUTH_PREVIEW: "public-google-v1", AFTERCUT_AUTH_GOOGLE: "on",
    AFTERCUT_AUTH_EMAIL: "off", AFTERCUT_AUTH_ORIGIN: origin, AFTERCUT_PUBLIC_GOOGLE_PROJECT: projectUrl,
    NEXT_PUBLIC_SUPABASE_URL: projectUrl, NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: "sb_publishable_" + "t".repeat(24),
  })) vi.stubEnv(name, value);
  mocks();
});
afterEach(() => {
  vi.unstubAllEnvs();
  vi.clearAllMocks();
  vi.useRealTimers();
});

test("verified ordinary Google actor stays separate from the owner vault", async () => {
  const actor = await verifyStudioVaultActor(request());
  expect(actor).toStrictEqual({ accountId, projectUrl, sessionId });
  expect(isVerifiedVaultOwner(actor)).toBe(false);
  expect(sdk.getUser).toHaveBeenCalledWith("mock");
  expect(sdk.getClaims).toHaveBeenCalledWith("mock");
});

test("a separately confirmed single email identity can qualify in the combined mode", async () => {
  vi.stubEnv("AFTERCUT_AUTH_PREVIEW", "public-google-password-v1");
  vi.stubEnv("AFTERCUT_AUTH_EMAIL", "on");
  vi.stubEnv("AFTERCUT_PUBLIC_GOOGLE_PASSWORD_PROJECT", projectUrl);
  mocks({ app_metadata: { provider: "email", providers: ["email"] },
    identities: [{ id: accountId, provider: "email", user_id: accountId,
      identity_data: { sub: accountId, email, email_verified: true } }] });
  expect(await verifyStudioVaultActor(request())).toMatchObject({ accountId });
});

test.each([
  [{ is_anonymous: true }, {}],
  [{ email_confirmed_at: undefined }, {}],
  [{ identities: [] }, {}],
  [{ identities: [...user.identities, user.identities[0]] }, {}],
  [{ factors: [{ status: "verified" }] }, {}],
  [{}, { sub: foreignId }],
  [{}, { iss: "https://other.invalid/auth/v1" }],
  [{}, { role: "service_role" }],
  [{}, { exp: 0 }],
  [{}, { aal: "unknown" }],
])("unqualified identity, MFA or runtime claim fails closed", async (userOverride, claimOverride) => {
  mocks(userOverride, claimOverride);
  expect(await verifyStudioVaultActor(request())).toBeNull();
});

test("AAL2 still needs a valid ordinary Studio identity", async () => {
  mocks({ factors: [{ status: "verified" }] }, { aal: "aal2" });
  expect(await verifyStudioVaultActor(request())).toMatchObject({ accountId });
  mocks({ is_anonymous: true }, { aal: "aal2" });
  expect(await verifyStudioVaultActor(request())).toBeNull();
});

test("legacy owner/provider cookies and off-mode never reach the studio credential actor", async () => {
  await expect(verifyStudioVaultActor(request({ cookie: "aftercut-preview-auth=parent-fixture" }))).resolves.toBeNull();
  await expect(verifyStudioVaultActor(request({ origin: "https://other.example.invalid" }))).resolves.toBeNull();
  vi.stubEnv("AFTERCUT_AUTH_PREVIEW", "local");
  await expect(verifyStudioVaultActor(request())).resolves.toBeNull();
  expect(sdk.getSession).not.toHaveBeenCalled();
});

test("readiness is redacted and refuses any foreign or overbroad row instead of revealing its existence", async () => {
  const actor = (await verifyStudioVaultActor(request()))!;
  const item = { account_id: accountId, provider: "groq", version: 3, removed: false, key_version: "test1" };
  expect(studioVaultReadiness(actor, [item])).toStrictEqual([
    { provider: "groq", version: 3, status: "stored-not-verified" },
  ]);
  expect(studioVaultReadiness(actor, [{ ...item, account_id: foreignId }])).toBeNull();
  expect(studioVaultReadiness(actor, [{ ...item, ciphertext: "not metadata" }])).toBeNull();
  expect(studioVaultReadiness(actor, [item, item])).toBeNull();
  expect(studioVaultReadiness({ ...actor }, [item])).toBeNull();
  expect(studioVaultReadiness(actor, [{ ...item, removed: true, key_version: null }]))
    .toStrictEqual([{ provider: "groq", version: 3, status: "not-stored" }]);
});

test("standard authenticated encryption writes a new nonce and binds the envelope to its exact account and revision", async () => {
  const actor = (await verifyStudioVaultActor(request()))!;
  const material = createSecretKey(Buffer.alloc(32, 18));
  const reviewedRing = { version: "test1", material };
  const sample = "fictional-secret.fixture-only";
  const first = sealStudioVaultCredential(actor, "groq", 3, sample, reviewedRing)!;
  expect(JSON.stringify(first)).not.toContain(sample);
  expect(sealStudioVaultCredential(actor, "groq", 3, sample, reviewedRing)?.nonce).not.toBe(first.nonce);
  expect(sealStudioVaultCredential(actor, "custom", 3, sample, reviewedRing)).toBeNull();
  expect(sealStudioVaultCredential({ ...actor }, "groq", 3, sample, reviewedRing)).toBeNull();

  const readInTest = (account: string, version: number) => {
    const decipher = createDecipheriv("aes-256-gcm", material, Buffer.from(first.nonce, "base64url"), { authTagLength: 16 });
    decipher.setAAD(Buffer.from(JSON.stringify([
      "aftercut-studio-account-credential-v1", projectUrl, account, "groq", version, first.key_version,
    ])));
    decipher.setAuthTag(Buffer.from(first.tag, "base64url"));
    return Buffer.concat([decipher.update(Buffer.from(first.ciphertext, "base64url")), decipher.final()]).toString("utf8");
  };
  expect(readInTest(accountId, 3)).toBe(sample);
  expect(() => readInTest(foreignId, 3)).toThrow();
  expect(() => readInTest(accountId, 4)).toThrow();
});

test("an issued ordinary actor expires before it can be reused later", async () => {
  vi.useFakeTimers();
  mocks();
  const actor = (await verifyStudioVaultActor(request()))!;
  expect(studioVaultReadiness(actor, [])).toEqual([]);
  await vi.advanceTimersByTimeAsync(15_001);
  expect(studioVaultReadiness(actor, [])).toBeNull();
});
