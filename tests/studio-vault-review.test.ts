import { createDecipheriv, createSecretKey } from "node:crypto";
import { NextRequest } from "next/server";
import { afterEach, beforeEach, expect, test, vi } from "vitest";

import { GET as mountedOrdinaryGet } from "@/app/api/studio/[ordinary]/route";
import { isVerifiedVaultOwner } from "@/server/auth/verified-owner";
import { openOrdinarySavedKey } from "@/server/credentials/studio-vault-reader";
import { createOrdinaryByokReview, ordinaryByokReviewPath, type OrdinaryByokReviewPorts } from "@/server/credentials/studio-byok-review";
import releaseFixture from "./fixtures/release-result.v1.json";
import { ordinaryPairs, type OrdinaryProvider, type OrdinarySelection } from "@/services/credentials/ordinary-provider";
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

const linkedAddress = "fixture@gmail.com";
const pairedAccount = (address = linkedAddress, googleClaims: Record<string, unknown> = {}) => ({
  email: address,
  app_metadata: { provider: "email", providers: ["email", "google"] },
  identities: [
    { id: accountId, provider: "email", user_id: accountId,
      identity_data: { sub: accountId, email: address, email_verified: true } },
    { id: googleSubject, provider: "google", user_id: accountId,
      identity_data: { sub: googleSubject, email: address, email_verified: true, ...googleClaims } },
  ] as const,
});
const authenticationMethods = (...methods: string[]) => methods.map(method => ({
  method, timestamp: Math.floor(Date.now() / 1_000) - 10,
}));
function combinedMode() {
  vi.stubEnv("AFTERCUT_AUTH_PREVIEW", "public-google-password-v1");
  vi.stubEnv("AFTERCUT_AUTH_EMAIL", "on");
  vi.stubEnv("AFTERCUT_PUBLIC_GOOGLE_PASSWORD_PROJECT", projectUrl);
}

test.each(["oauth", "password", "email/signup"])("the same linked confirmed account qualifies through a signed %s session without owner access", async method => {
  combinedMode();
  mocks(pairedAccount(), { amr: authenticationMethods(method) });
  const actor = await verifyStudioVaultActor(request());
  expect(actor).toStrictEqual({ accountId, projectUrl, sessionId });
  expect(isVerifiedVaultOwner(actor)).toBe(false);
});

test("a combined pair still needs AAL2 when MFA is verified", async () => {
  combinedMode();
  const user = { ...pairedAccount(), factors: [{ status: "verified" }] };
  mocks(user, { amr: authenticationMethods("oauth") });
  expect(await verifyStudioVaultActor(request())).toBeNull();
  mocks(user, { aal: "aal2", amr: authenticationMethods("totp", "oauth", "token_refresh") });
  expect(await verifyStudioVaultActor(request())).toMatchObject({ accountId, sessionId });
});

test("Google-only mode still rejects a verified linked pair", async () => {
  mocks(pairedAccount(), { amr: authenticationMethods("oauth") });
  expect(await verifyStudioVaultActor(request())).toBeNull();
});

test.each([
  ["non-authoritative address", pairedAccount("fixture@example.invalid")],
  ["mismatched linked email", pairedAccount(linkedAddress, { email: "other@gmail.com" })],
  ["mismatched Google subject", pairedAccount(linkedAddress, { sub: "OtherGoogleSubject" })],
  ["unverified Google identity despite editable metadata", { ...pairedAccount(linkedAddress, { email_verified: false }),
    user_metadata: { email: linkedAddress, email_verified: true, sub: googleSubject } }],
  ["foreign identity UUID", { ...pairedAccount(), identities: [pairedAccount().identities[0],
    { ...pairedAccount().identities[1], user_id: foreignId }] }],
  ["duplicate identity", { ...pairedAccount(), identities: [pairedAccount().identities[0], pairedAccount().identities[0]] }],
  ["extra identity", { ...pairedAccount(), identities: [...pairedAccount().identities, pairedAccount().identities[0]] }],
  ["unverified native identity", { ...pairedAccount(), identities: [
    { ...pairedAccount().identities[0], identity_data: { ...pairedAccount().identities[0].identity_data, email_verified: false } },
    pairedAccount().identities[1],
  ] }],
  ["unconfirmed account", { ...pairedAccount(), email_confirmed_at: undefined }],
])("the linked path rejects %s even with an otherwise approved session", async (_case, identity) => {
  combinedMode();
  mocks(identity, { amr: authenticationMethods("oauth") });
  expect(await verifyStudioVaultActor(request())).toBeNull();
});

test.each([undefined, [], ["recovery"], ["otp"], ["magiclink"], ["token_refresh"], ["oauth", "recovery"],
  ["oauth", "password"], ["oauth", "totp"]].map(methods => ({ methods })))(
  "linked identities need one qualifying signed primary method ($methods)", async ({ methods }) => {
    combinedMode();
    mocks(pairedAccount(), { amr: methods && authenticationMethods(...methods) });
    expect(await verifyStudioVaultActor(request())).toBeNull();
  },
);

test("an authoritative same-domain Workspace pair can qualify, but a future auth assertion cannot", async () => {
  combinedMode();
  const workspace = pairedAccount("fixture@example.invalid", { custom_claims: { hd: "example.invalid" } });
  mocks(workspace, { amr: authenticationMethods("password") });
  expect(await verifyStudioVaultActor(request())).toMatchObject({ accountId, sessionId });
  mocks(workspace, { amr: [{ method: "password", timestamp: Math.floor(Date.now() / 1_000) + 60 }] });
  expect(await verifyStudioVaultActor(request())).toBeNull();
});

test("linked identities never fill in a mismatched, expired or foreign signed session", async () => {
  combinedMode();
  const method = authenticationMethods("oauth");
  for (const overrides of [{ sub: foreignId }, { exp: 0 }, { iss: "https://other.invalid/auth/v1" },
    { role: "service_role" }, { session_id: "not-a-session" }]) {
    mocks(pairedAccount(), { amr: method, ...overrides });
    expect(await verifyStudioVaultActor(request())).toBeNull();
  }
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

const demoModel = { provider: "groq", model: "openai/gpt-oss-20b" } as const;
const fictionalKey = "gsk_" + "aftercut_fixture_only_never_sent_to_a_provider";
const publicBrief = { topic: "A fictional film about a ferry.", language: "en", type: "film" };
const keyring = { version: "test2", material: createSecretKey(Buffer.alloc(32, 27)) };
type Stored = {
  account_id: string;
  provider: OrdinaryProvider;
  version: number;
  removed: boolean;
  key_version: string | null;
};
type Envelope = NonNullable<Parameters<OrdinaryByokReviewPorts["compareAndWrite"]>[0]["envelope"]>;

function ordinaryFixture(mayUseModel = true, availableProviders: readonly OrdinaryProvider[] = ["groq"]) {
  const rows = new Map<string, { metadata: Stored; sealed: Envelope | null }>();
  const storeKey = (actor: { projectUrl: string; accountId: string }) => actor.projectUrl + "/" + actor.accountId;
  const readMetadata: OrdinaryByokReviewPorts["readMetadata"] = async actor => {
    return [...rows.entries()].filter(([key]) => key.startsWith(storeKey(actor) + "/")).map(([, row]) => row.metadata);
  };
  const compareAndWrite: OrdinaryByokReviewPorts["compareAndWrite"] = async op => {
    const key = storeKey(op.actor) + "/" + op.provider;
    if ((rows.get(key)?.metadata.version ?? null) !== op.expectedVersion) return { status: "stale" };
    const metadata: Stored = {
      account_id: op.actor.accountId, provider: op.provider, version: op.nextVersion,
      removed: !op.envelope, key_version: op.envelope?.key_version ?? null,
    };
    rows.set(key, { metadata, sealed: op.envelope });
    return { status: "stored", row: metadata };
  };
  const checkExactRoute = vi.fn<OrdinaryByokReviewPorts["checkExactRoute"]>(async (req, signal) =>
    mayUseModel && !signal.aborted && rows.get(storeKey(req.actor) + "/" + req.selection.provider)?.metadata.version === req.version
      ? true : "model-not-verified");
  const dispatchOnce = vi.fn<OrdinaryByokReviewPorts["dispatchOnce"]>(async req => {
    // This synthetic executor is separate from the writer port and never
    // contacts Groq. It proves the scope/version used to open a sealed record.
    const item = rows.get(storeKey(req.actor) + "/" + req.selection.provider);
    const stored = item?.sealed;
    if (req.signal.aborted || !stored || !item || item.metadata.version !== req.version ||
        !ordinaryPairs.some(pair => pair.provider === req.selection.provider && pair.model === req.selection.model)) return null;
    const plaintext = openOrdinarySavedKey(req.actor, req.selection.provider, req.version, stored, keyring);
    if (plaintext !== fictionalKey) return null;
    return { ...releaseFixture, requestId: req.requestId, generation: { ...releaseFixture.generation, ...req.selection } };
  });
  const http = createOrdinaryByokReview({ readMetadata, compareAndWrite, keyring, checkExactRoute, dispatchOnce, availableProviders });
  return { http, rows, checkExactRoute, dispatchOnce };
}

function attempt(path: string, method: string, body?: unknown, custom: Record<string, string> = {}) {
  return new NextRequest(origin + path, {
    method, headers: { ...headers, ...custom, ...(body === undefined ? {} : { "content-type": "application/json" }) },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  });
}
const credentials = ordinaryByokReviewPath.credentials;
const readiness = ordinaryByokReviewPath.readiness;
const generation = ordinaryByokReviewPath.generation;
type Http = ReturnType<typeof createOrdinaryByokReview>;
async function form(http: Http) {
  const response = await http(attempt(credentials, "GET"));
  const body = await response.json() as { accountStamp: string; credentials: unknown };
  expect(response.headers.get("cache-control")).toContain("no-store");
  expect(response.status).toBe(200);
  return body;
}
const saveBody = (accountStamp: string, expectedVersion: number | null, provider: OrdinaryProvider = "groq") => ({
  schemaVersion: 1, accountStamp, provider, expectedVersion, key: fictionalKey,
});
const modelBody = (accountStamp: string, version = 1, selection: OrdinarySelection = demoModel) => ({
  schemaVersion: 1, accountStamp, version, selection,
});
async function makeReady(http: Http, accountStamp: string, version = 1, selection: OrdinarySelection = demoModel) {
  const response = await http(attempt(readiness, "POST", modelBody(accountStamp, version, selection)));
  expect(response.status).toBe(200);
  return (await response.json() as { revision: string }).revision;
}
const sendBody = (accountStamp: string, revision: string, version = 1, selection: OrdinarySelection = demoModel) => ({
  ...modelBody(accountStamp, version, selection), revision, input: publicBrief, consent: true,
});
function impersonate(id: string, session = sessionId) {
  mocks({ id, identities: [{ ...user.identities[0], user_id: id }] }, { sub: id, session_id: session });
}

test("ordinary flow seals before saving, redacts status, qualifies exactly one route and dispatches one deliberate public request", async () => {
  const { http, rows, checkExactRoute, dispatchOnce } = ordinaryFixture();
  const opened = await form(http);
  expect(opened.credentials).toEqual([]);
  const saved = await http(attempt(credentials, "POST", saveBody(opened.accountStamp, null)));
  expect(saved.status).toBe(200);
  const serialized = JSON.stringify([...rows.values()]);
  expect(serialized).not.toContain(fictionalKey);
  expect(serialized).toContain("ciphertext");
  const account = await form(http);
  expect(account.credentials).toEqual([{ provider: "groq", version: 1, status: "stored-not-verified" }]);
  expect(JSON.stringify(account)).not.toMatch(/ciphertext|key_version|account_id/);
  expect(JSON.stringify(account)).not.toContain(fictionalKey);
  expect(dispatchOnce).not.toHaveBeenCalled();
  expect(checkExactRoute).not.toHaveBeenCalled();
  expect((await http(attempt(generation, "POST", sendBody(account.accountStamp, "0".repeat(64))))).status).toBe(409);

  const rev = await makeReady(http, account.accountStamp);
  expect(checkExactRoute).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({
    version: 1, selection: demoModel,
  }), expect.any(AbortSignal));
  expect(checkExactRoute.mock.calls[0]?.[0]).not.toHaveProperty("input");
  const fire = () => http(attempt(generation, "POST", sendBody(account.accountStamp, rev)));
  const results = await Promise.all([fire(), fire()]);
  expect(results.map(item => item.status).sort()).toEqual([200, 409]);
  const response = (await results.find(item => item.ok)!.json()) as { generation: unknown };
  expect(response.generation).toMatchObject(demoModel);
  expect(dispatchOnce).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({ input: publicBrief, selection: demoModel, version: 1 }));
  expect((await fire()).status).toBe(409);
});

test("ordinary account, changed session, stale form/CAS and removed key never dispatch another account or revision", async () => {
  const { http, dispatchOnce } = ordinaryFixture();
  const first = await form(http);
  expect((await http(attempt(credentials, "POST", saveBody(first.accountStamp, null)))).status).toBe(200);
  const rev = await makeReady(http, first.accountStamp);
  impersonate(foreignId);
  const other = await form(http);
  expect(other.credentials).toEqual([]);
  expect((await http(attempt(credentials, "POST", saveBody(first.accountStamp, 1)))).status).toBe(409);
  expect((await http(attempt(generation, "POST", sendBody(other.accountStamp, rev)))).status).toBe(409);
  impersonate(accountId, "00000000-0000-4000-8000-000000000004");
  expect((await http(attempt(generation, "POST", sendBody(first.accountStamp, rev)))).status).toBe(409);
  impersonate(accountId);
  const secondSession = await form(http);
  expect((await http(attempt(credentials, "POST", saveBody(first.accountStamp, 1)))).status).toBe(409);
  expect((await http(attempt(credentials, "POST", saveBody(secondSession.accountStamp, null)))).status).toBe(409);
  const oldGrant = await makeReady(http, secondSession.accountStamp);
  const deletion = await http(attempt(credentials, "DELETE", {
    schemaVersion: 1, accountStamp: secondSession.accountStamp, provider: "groq", expectedVersion: 1,
  }));
  expect(await deletion.json()).toMatchObject({ credential: { version: 2, status: "not-stored" } });
  expect((await http(attempt(generation, "POST", sendBody(secondSession.accountStamp, oldGrant)))).status).toBe(409);
  expect(dispatchOnce).not.toHaveBeenCalled();
});

test("unready catalog, non-consent, foreign model, private fields, production/default and unverified requests fail closed", async () => {
  const { http, checkExactRoute, dispatchOnce } = ordinaryFixture(false);
  const initial = await form(http);
  await http(attempt(credentials, "POST", saveBody(initial.accountStamp, null)));
  expect((await http(attempt(readiness, "POST", modelBody(initial.accountStamp)))).status).toBe(409);
  expect(checkExactRoute).toHaveBeenCalledTimes(1);
  for (const tampered of [
    { ...sendBody(initial.accountStamp, "0".repeat(64)), consent: false },
    { ...sendBody(initial.accountStamp, "0".repeat(64)), input: { ...publicBrief, attachments: ["private.txt"] } },
    { ...sendBody(initial.accountStamp, "0".repeat(64)), selection: { provider: "groq", model: "some-other-model" } },
  ]) expect((await http(attempt(generation, "POST", tampered))).status).toBe(400);
  expect((await http(attempt(credentials, "GET", undefined, { cookie: "aftercut-preview-auth=owner-only" }))).status).toBe(403);
  expect((await http(attempt(readiness, "POST", modelBody(initial.accountStamp), { origin: "https://other.invalid" }))).status).toBe(403);
  mocks({ factors: [{ status: "verified" }] });
  expect((await http(attempt(credentials, "GET"))).status).toBe(403);
  mocks();
  expect((await createOrdinaryByokReview()(attempt(credentials, "GET"))).status).toBe(503);
  vi.stubEnv("NODE_ENV", "production");
  expect((await http(attempt(credentials, "GET"))).status).toBe(503);
  expect(dispatchOnce).not.toHaveBeenCalled();
});

test("a failed synthetic send consumes its admission and never retries or substitutes a fixture", async () => {
  const { http, dispatchOnce } = ordinaryFixture();
  dispatchOnce.mockResolvedValueOnce({ ...releaseFixture, requestId: accountId });
  const initial = await form(http);
  await http(attempt(credentials, "POST", saveBody(initial.accountStamp, null)));
  const rev = await makeReady(http, initial.accountStamp);
  const fire = () => http(attempt(generation, "POST", sendBody(initial.accountStamp, rev)));
  const failed = await fire();
  expect(failed.status).toBe(502);
  expect(await failed.json()).toMatchObject({ ok: false, code: "INVALID_RESPONSE" });
  expect((await fire()).status).toBe(409);
  expect(dispatchOnce).toHaveBeenCalledTimes(1);
});

test("all three exact pairs store and check independently; equal key versions cannot exchange grants", async () => {
  const { http, dispatchOnce } = ordinaryFixture(true, ["groq", "google", "openrouter"]);
  const { accountStamp } = await form(http);
  for (const pair of ordinaryPairs) {
    const saved = await http(attempt(credentials, "POST", saveBody(accountStamp, null, pair.provider)));
    expect(saved.status).toBe(200);
  }
  const [groq, google, router] = ordinaryPairs;
  expect(groq && google && router).toBeTruthy();
  const first = await makeReady(http, accountStamp, 1, groq!);
  const second = await makeReady(http, accountStamp, 1, google!);
  const third = await makeReady(http, accountStamp, 1, router!);
  expect((await http(attempt(generation, "POST", sendBody(accountStamp, first, 1, google!)))).status).toBe(409);
  expect((await http(attempt(generation, "POST", sendBody(accountStamp, second, 1, router!)))).status).toBe(409);
  expect(dispatchOnce).not.toHaveBeenCalled();
  const dispatched = await http(attempt(generation, "POST", sendBody(accountStamp, third, 1, router!)));
  expect(dispatched.status).toBe(200);
  expect(dispatchOnce).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({ selection: router, version: 1 }));
});

test("the mounted ordinary route is closed with no enrollment, database, or keyring configuration", async () => {
  vi.stubEnv("AFTERCUT_STUDIO_BYOK", "");
  const response = await mountedOrdinaryGet(attempt(credentials, "GET"));
  expect(response.status).toBe(503);
  expect(response.headers.get("cache-control")).toContain("no-store");
  expect(sdk.getSession).not.toHaveBeenCalled();
  expect((await mountedOrdinaryGet(attempt("/api/studio/unrelated", "GET"))).status).toBe(404);
});
