import { NextRequest } from "next/server";
import { afterEach, expect, test, vi } from "vitest";

import { GET, POST } from "@/app/api/studio/[ordinary]/route";
import releaseFixture from "./fixtures/release-result.v1.json";

vi.mock("server-only", () => ({}));
const mock = vi.hoisted(() => ({
  auth: { getSession: vi.fn(), getUser: vi.fn(), getClaims: vi.fn() },
  database: vi.fn(), catalog: vi.fn(), prepare: vi.fn(), vendor: vi.fn(),
}));
vi.mock("@/server/auth/session", async original => ({
  ...(await original<typeof import("@/server/auth/session")>()),
  createRestrictedSession: () => ({ client: { auth: mock.auth } }),
}));
vi.mock("postgres", () => ({ default: mock.database }));
vi.mock("@/server/byok/model-catalog", () => ({ catalogListsQualifiedModel: mock.catalog }));
vi.mock("@/server/byok/provider-adapters", () => ({
  preparePersonalAttempt: mock.prepare, callPreparedProviderOnce: mock.vendor,
}));

const origin = "http://localhost:3002";
const project = "https://" + "a".repeat(20) + ".supabase.co";
const accountId = "00000000-0000-4000-8000-000000000001";
const sessionId = "00000000-0000-4000-8000-000000000002";
const fictional = "gsk_" + "ordinary_wire_fixture_never_a_real_key";
const email = "fixture@gmail.com";
const subject = "123456789012345678901";
const selection = { provider: "groq", model: "openai/gpt-oss-20b" };
const privateApi = "/api/studio/provider-";

function req(path: string, body?: unknown) {
  return new NextRequest(origin + privateApi + path, {
    method: body === undefined ? "GET" : "POST",
    headers: { host: "localhost:3002", origin, "sec-fetch-site": "same-origin",
      cookie: "aftercut-restricted-google=local-wire-only",
      ...(body === undefined ? {} : { "content-type": "application/json" }) },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  });
}

afterEach(() => { vi.useRealTimers(); vi.unstubAllEnvs(); vi.unstubAllGlobals(); vi.clearAllMocks(); });
test("ordinary sends use separate durable grants while keeping split TLS roles and in-flight guards", async () => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date("2030-01-02T12:00:00.000Z"));
  const hostname = "db." + project.substring(8);
  const endpoint = (role: string, suffix: string) => "postgresql://" + role + ":" + ("fixture" + suffix) + "@" + hostname + ":5432/postgres";
  for (const [key, value] of Object.entries({
    NODE_ENV: "development", AFTERCUT_AUTH_PREVIEW: "public-google-password-v1", AFTERCUT_AUTH_GOOGLE: "on",
    AFTERCUT_AUTH_EMAIL: "on", AFTERCUT_AUTH_ORIGIN: origin, AFTERCUT_PUBLIC_GOOGLE_PASSWORD_PROJECT: project,
    NEXT_PUBLIC_SUPABASE_URL: project, NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: "sb_publishable_" + "a".repeat(24),
    AFTERCUT_STUDIO_BYOK: "approved-ordinary-local-v1", AFTERCUT_STUDIO_BYOK_PROJECT: project,
    AFTERCUT_STUDIO_BYOK_SEND: "approved-exact-grants-v2", AFTERCUT_STUDIO_VAULT_KEY_VERSION: "fixture",
    AFTERCUT_STUDIO_VAULT_KEY: Buffer.alloc(32, 17).toString("base64url"),
    AFTERCUT_STUDIO_VAULT_WRITER_URL: endpoint("aftercut_studio_writer_login", "writer"),
    AFTERCUT_STUDIO_VAULT_EXECUTOR_URL: endpoint("aftercut_studio_executor_login", "executor"),
  })) vi.stubEnv(key, value);
  vi.stubEnv("AFTERCUT_STUDIO_BYOK_PERMITS", undefined);
  authenticateFixture();
  let metadata: Record<string, unknown> | undefined;
  let sealed: Record<string, unknown> | undefined;
  const committed = new Set<string>();
  let revokeDuringVaultRead = false;
  let supersedeDuringVaultRead = false;
  let supersedingStamp = "";
  mock.database.mockImplementation((url: string, options: { ssl: unknown }) => {
    const writer = new URL(url).username === "aftercut_studio_writer_login";
    expect(options.ssl).toEqual({ rejectUnauthorized: true, servername: hostname });
    return { begin: async (work: (sql: (parts: TemplateStringsArray, ...values: unknown[]) => Promise<unknown>) => Promise<unknown>) => {
      let admitted: string | undefined;
      let protocol = false;
      const value = await work(async (parts, ...values) => {
        const statement = parts.join("?");
        if (statement.includes("as valid")) return [{ valid: true }];
        if (statement.includes("'aftercut.studio_admission_protocol'")) {
          expect(writer).toBe(false);
          expect(statement).toContain("'exact-grant-v2',true");
          protocol = true;
          return [];
        }
        if (statement.includes("advisory_xact_lock") || statement.includes("set_config") || statement.includes("set local role")) return [];
        if (statement.includes("select account_id, provider")) { expect(writer).toBe(true); return metadata ? [metadata] : []; }
        if (statement.includes("insert into aftercut_studio_vault_private.credentials_v1")) {
          expect(writer).toBe(true);
          const [id, provider, version, removed, key_version, nonce, ciphertext, tag] = values;
          metadata = { account_id: id, provider, version, removed, key_version };
          sealed = { key_version, nonce, ciphertext, tag };
          expect(ciphertext).not.toBe(fictional);
          return [metadata];
        }
        if (statement.includes("select key_version, nonce")) {
          expect(writer).toBe(false);
          expect(values).toEqual([accountId, selection.provider, 1]);
          if (revokeDuringVaultRead) vi.stubEnv("AFTERCUT_STUDIO_BYOK_SEND", undefined);
          if (supersedeDuringVaultRead) {
            const fresh = await GET(req("keys"));
            expect(fresh.status).toBe(200);
            supersedingStamp = ((await fresh.json()) as { accountStamp: string }).accountStamp;
          }
          return sealed ? [sealed] : [];
        }
        if (statement.includes("dispatch_admissions_v1")) {
          expect(writer).toBe(false);
          expect(protocol).toBe(true);
          expect(statement).toContain("on conflict (grant_id) do nothing returning grant_id");
          const grant = values[3];
          if (typeof grant !== "string") throw new Error("Expected an opaque fixture grant");
          if (committed.has(grant)) return [];
          admitted = grant;
          return [{ grant_id: grant }];
        }
        throw new Error("Unexpected fixture query");
      });
      if (admitted) committed.add(admitted);
      return value;
    } };
  });
  mock.catalog.mockImplementation(async input => {
    expect(input).toEqual({ ...selection, key: fictional });
    return true;
  });
  mock.prepare.mockImplementation((_selection, input) => {
    expect(input).toEqual({ topic: "A fictional film.", language: "en" });
    return { fixture: true };
  });
  const vendorEntered = Promise.withResolvers<void>();
  const releaseFirst = Promise.withResolvers<void>();
  mock.vendor.mockImplementation(async () => {
    expect(committed.size).toBe(mock.vendor.mock.calls.length);
    if (mock.vendor.mock.calls.length === 1) {
      vendorEntered.resolve();
      await releaseFirst.promise;
    }
    return { state: "valid", adapter: { ...selection, usage: { inputTokens: 10, outputTokens: 15 }, latencyMs: 10,
      context: { facts: [], observations: [], hypotheses: [], unknowns: [], constraints: [] },
      output: { titles: releaseFixture.kit.titles, description: "Fictional sample output for tests only.",
        hashtags: releaseFixture.kit.hashtags, tags: releaseFixture.kit.tags } } };
  });

  const { accountStamp } = await (await GET(req("keys"))).json() as { accountStamp: string };
  const saved = await POST(req("keys", { schemaVersion: 1, accountStamp, provider: selection.provider, expectedVersion: null, key: fictional }));
  expect(saved.status).toBe(200);
  expect(await saved.json()).toEqual({ schemaVersion: 1, ok: true, credential: { provider: "groq", version: 1, status: "stored-not-verified" } });
  expect(mock.catalog).not.toHaveBeenCalled();
  expect(mock.vendor).not.toHaveBeenCalled();
  const model = { schemaVersion: 1, accountStamp, version: 1, selection };
  vi.stubEnv("AFTERCUT_STUDIO_BYOK_SEND", "approved-one-per-day-v1");
  const legacy = await POST(req("ready", model));
  expect(legacy.status).toBe(409);
  expect(await legacy.json()).toMatchObject({ code: "NOT_READY", reason: "catalog-unavailable" });
  expect(mock.catalog).not.toHaveBeenCalled();
  vi.stubEnv("AFTERCUT_STUDIO_BYOK_SEND", "approved-exact-grants-v2");

  // Settings verifies the new key, then Studio opens immediately on a fresh form.
  expect((await POST(req("ready", model))).status).toBe(200);
  const fresh = await (await GET(req("keys"))).json() as { accountStamp: string };
  expect(fresh.accountStamp).not.toBe(accountStamp);
  model.accountStamp = fresh.accountStamp;
  const ready = await POST(req("ready", model));
  expect(ready.status).toBe(200);
  const permit = await ready.json() as { revision: string };
  const send = (revision: string) => req("generate", { ...model, revision, consent: true, input: { topic: "A fictional film.", language: "en" } });
  const pending = Promise.resolve(POST(send(permit.revision)));
  try {
    await Promise.race([vendorEntered.promise, pending.then(() => { throw new Error("First fixture did not reach dispatch"); })]);
    // Two requests from this authenticated session can represent different
    // tabs; the existing account/provider guard still spans provider egress.
    expect((await POST(send(permit.revision))).status).toBe(409);
    expect((await POST(req("ready", model))).status).toBe(409);
    expect(mock.catalog).toHaveBeenCalledTimes(1);
    expect(mock.vendor).toHaveBeenCalledTimes(1);
  } finally {
    releaseFirst.resolve();
  }
  const sent = await pending;
  expect(sent.status).toBe(200);
  expect(await sent.json()).toMatchObject({ ok: true, generation: selection });
  expect((await POST(send(permit.revision))).status).toBe(409);

  vi.advanceTimersByTime(10_001);
  const readyAgain = await POST(req("ready", model));
  expect(readyAgain.status).toBe(200);
  const again = await readyAgain.json() as { revision: string };
  expect(again.revision).not.toBe(permit.revision);
  const second = await POST(send(again.revision));
  expect(second.status).toBe(200);
  expect(await second.json()).toMatchObject({ ok: true, generation: selection });
  expect((await POST(send(again.revision))).status).toBe(409);
  expect(committed).toEqual(new Set([permit.revision, again.revision]));
  expect(mock.vendor).toHaveBeenCalledTimes(2);
  expect(mock.database).toHaveBeenCalledTimes(2);

  // A policy revocation during the executor read cannot send the stored key
  // to even the first model-catalog page.
  vi.advanceTimersByTime(10_001);
  revokeDuringVaultRead = true;
  const revoked = await POST(req("ready", model));
  expect(revoked.status).toBe(409);
  expect(await revoked.json()).toMatchObject({ code: "NOT_READY", reason: "catalog-unavailable" });
  expect(mock.catalog).toHaveBeenCalledTimes(2);
  revokeDuringVaultRead = false;

  // Another legitimate metadata refresh may supersede this session's form
  // while the vault read is pending. The obsolete check cannot reach egress.
  vi.advanceTimersByTime(10_001);
  vi.stubEnv("AFTERCUT_STUDIO_BYOK_SEND", "approved-exact-grants-v2");
  supersedeDuringVaultRead = true;
  const superseded = await POST(req("ready", model));
  expect(superseded.status).toBe(409);
  expect(await superseded.json()).toMatchObject({ code: "STALE_VERSION" });
  expect(supersedingStamp).not.toBe(model.accountStamp);
  expect(mock.catalog).toHaveBeenCalledTimes(2);
  supersedeDuringVaultRead = false;

  // The adapter's guarded transport is rechecked on every attempt. Synthetic
  // Disable sending between catalog pages while the actor and form stay current.
  vi.advanceTimersByTime(10_001);
  const fakeTransport = vi.fn(async () => new Response(null, { status: 200 }));
  vi.stubGlobal("fetch", fakeTransport);
  mock.catalog.mockImplementationOnce(async (_input, signal, transport: typeof fetch) => {
    expect((await transport("https://catalog.invalid/first", { signal })).status).toBe(200);
    vi.stubEnv("AFTERCUT_STUDIO_BYOK_SEND", undefined);
    expect((await transport("https://catalog.invalid/next", { signal })).status).toBe(403);
    return true;
  });
  const checkedModel = { ...model, accountStamp: supersedingStamp };
  const timedPolicy = await POST(req("ready", checkedModel));
  expect(timedPolicy.status).toBe(409);
  expect(await timedPolicy.json()).toMatchObject({ code: "NOT_READY", reason: "catalog-unavailable" });
  expect(mock.catalog).toHaveBeenCalledTimes(3);
  expect(fakeTransport).toHaveBeenCalledTimes(1);

  // Provider refusal remains authoritative even without operator permits.
  vi.stubEnv("AFTERCUT_STUDIO_BYOK_SEND", "approved-exact-grants-v2");
  vi.advanceTimersByTime(10_001);
  fakeTransport.mockResolvedValueOnce(new Response("PRIVATE_UPSTREAM_RESULT", { status: 403 }));
  mock.catalog.mockImplementationOnce(async (_input, signal, transport: typeof fetch) =>
    (await transport("https://catalog.invalid/refused", { signal })).ok);
  const refusal = await POST(req("ready", checkedModel));
  expect(refusal.status).toBe(409);
  const body = await refusal.json();
  expect(body).toMatchObject({ code: "NOT_READY", reason: "catalog-refused" });
  for (const privateValue of [fictional, accountId, "PRIVATE_UPSTREAM_RESULT"])
    expect(JSON.stringify(body)).not.toContain(privateValue);
  expect(fakeTransport).toHaveBeenCalledTimes(2);
  expect(mock.vendor).toHaveBeenCalledTimes(2);

  // Legacy expired approvals must not block a valid personal key.
  vi.advanceTimersByTime(10_001);
  vi.stubEnv("AFTERCUT_STUDIO_BYOK_PERMITS", JSON.stringify([{ accountId, policy: {
    selection, expiresAt: "2000-01-01T00:00:00.000Z" } }]));
  const verified = await POST(req("ready", checkedModel));
  expect(verified.status).toBe(200);
  const direct = await verified.json() as { revision: string };
  const directRequest = () => req("generate", { ...checkedModel, revision: direct.revision,
    consent: true, input: { topic: "A fictional film.", language: "en" } });
  expect((await POST(directRequest())).status).toBe(200);
  expect(mock.prepare).toHaveBeenLastCalledWith(selection, { topic: "A fictional film.", language: "en" }, fictional);
  expect((await POST(directRequest())).status).toBe(409);
  expect(mock.vendor).toHaveBeenCalledTimes(3);
}, 20_000);

function authenticateFixture() {
  mock.auth.getSession.mockResolvedValue({ data: { session: { access_token: "synthetic" } }, error: null });
  mock.auth.getUser.mockResolvedValue({ data: { user: {
    id: accountId, is_anonymous: false, confirmed_at: "fixture", email_confirmed_at: "fixture", email,
    app_metadata: { provider: "email", providers: ["email", "google"] },
    identities: [
      { id: accountId, user_id: accountId, provider: "email", identity_data: { sub: accountId, email, email_verified: true } },
      { id: subject, user_id: accountId, provider: "google", identity_data: { sub: subject, email, email_verified: true } },
    ],
  } }, error: null });
  mock.auth.getClaims.mockResolvedValue({ data: { claims: {
    iss: project + "/auth/v1", sub: accountId, session_id: sessionId, exp: Math.floor(Date.now() / 1000) + 120,
    aud: "authenticated", role: "authenticated", is_anonymous: false, aal: "aal1",
    amr: [{ method: "oauth", timestamp: Math.floor(Date.now() / 1000) }],
  } }, error: null });

}

test("hosted routes share encrypted credentials and consume a ticket once across handlers", async () => {
  const site = "https://tryaftercut.vercel.app";
  for (const [name, value] of Object.entries({
    NODE_ENV: "production", VERCEL_ENV: "production", AFTERCUT_AUTH_PREVIEW: "public-google-password-v1",
    AFTERCUT_AUTH_GOOGLE: "on", AFTERCUT_AUTH_EMAIL: "on", AFTERCUT_AUTH_ORIGIN: site,
    AFTERCUT_PUBLIC_GOOGLE_PASSWORD_PROJECT: project, NEXT_PUBLIC_SUPABASE_URL: project,
    NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: "sb_publishable_" + "a".repeat(24),
    AFTERCUT_HOSTED_VAULT_KEY: Buffer.alloc(32, 11).toString("base64url"),
    AFTERCUT_HOSTED_RPC_SECRET: Buffer.alloc(32, 12).toString("base64url"),
  })) vi.stubEnv(name, value);
  authenticateFixture();
  function request(path: string, body?: unknown) {
    const headers = new Headers(req(path, body).headers);
    headers.set("host", new URL(site).host);
    headers.set("origin", site);
    return new NextRequest(site + privateApi + path, { headers, method: body ? "POST" : "GET",
      ...(body ? { body: JSON.stringify(body) } : {}) });
  }
  let envelope: unknown;
  let ticket = "";
  const row = { account_id: accountId, provider: "groq", version: 1, removed: false, key_version: "hosted1" };
  vi.stubGlobal("fetch", vi.fn(async (url, init) => {
    expect(url).toBe(project + "/rest/v1/rpc/aftercut_keys_v1");
    expect(init.body).not.toContain(fictional);
    const { op, args } = JSON.parse(init.body);
    expect(args).toMatchObject({ owner: accountId, session: sessionId });
    if (op === "status" || op === "metadata") return Response.json(envelope ? [row] : []);
    if (op === "write") { envelope = args.envelope; return Response.json(row); }
    if (op === "check") return Response.json(envelope);
    if (op === "issue") { ticket = args.revision; return Response.json(true); }
    if (op === "consume" && ticket === args.revision) { ticket = ""; return Response.json(envelope); }
    return Response.json(null);
  }));
  mock.catalog.mockResolvedValue(true);
  mock.prepare.mockReturnValue({});
  mock.vendor.mockResolvedValue({ state: "unavailable" });
  const { accountStamp } = await (await GET(request("keys"))).json();
  const base = { schemaVersion: 1, accountStamp };
  expect((await POST(request("keys", { ...base, provider: "groq", expectedVersion: null, key: fictional }))).status).toBe(200);
  const model = { ...base, version: 1, selection };
  const { revision } = await (await POST(request("ready", model))).json();
  expect(mock.catalog).toHaveBeenCalledWith({ ...selection, key: fictional }, expect.anything(), expect.anything());
  const send = () => POST(request("generate", { ...model, revision, consent: true,
    input: { topic: "A fictional film.", language: "en" } }));
  expect((await send()).status).toBe(502);
  expect((await send()).status).toBe(409);
  expect(mock.vendor).toHaveBeenCalledTimes(1);
});
