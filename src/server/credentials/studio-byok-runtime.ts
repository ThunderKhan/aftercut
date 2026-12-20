import "server-only";

import { createHash, createSecretKey, randomUUID, timingSafeEqual } from "node:crypto";
import postgres, { type TransactionSql } from "postgres";
import { z } from "zod";

import { getStudioGoogleAuth } from "@/server/auth/config";
import { callPreparedProviderOnce, prepareProviderAttempt } from "@/server/byok/provider-adapters";
import { providerGrant, qualification } from "@/server/byok/provider-policy";
import { catalogListsQualifiedModel } from "@/server/byok/model-catalog";
import { ordinaryProvider } from "@/services/credentials/ordinary-provider";
import type { OrdinaryReadinessReason } from "@/services/credentials/ordinary-readiness";
import { exchangeRelease } from "@/services/release-contract";

import { createOrdinaryByokReview, type OrdinaryByokReviewPorts, type OrdinaryVaultActor } from "./studio-byok-review";
import { openOrdinarySavedKey } from "./studio-vault-reader";
import { isCurrentStudioVaultActor } from "./studio-vault-review";

// Only explicitly opted-in, no-charge, direct BYOK connections can renew.
// A dated permit cannot be silently upgraded, even by adding the marker.
const directConnection = providerGrant.safeExtend({
  renewal: z.literal("verified-direct-byok-v1"),
}).refine(({ selection }) => selection.provider === "groq" || selection.provider === "google");
const connectionPolicy = z.union([qualification, directConnection]);

const permitList = z.array(z.strictObject({
  accountId: z.uuid(),
  evidenceSha256: z.string().regex(/^[a-f0-9]{64}$/u),
  policy: connectionPolicy,
})).max(30).refine(rows => new Set(rows.map(row => row.accountId + ":" + row.policy.selection.provider)).size === rows.length);

function database(value: string | undefined, hostname: string, login: string) {
  if (!value) return null;
  try {
    const address = new URL(value);
    return address.protocol === "postgresql:" && address.hostname === hostname && address.username === login &&
      Boolean(address.password) && address.pathname === "/postgres" && (!address.port || address.port === "5432") &&
      !address.search && !address.hash ? address : null;
  } catch {
    return null;
  }
}

function configuration() {
  const auth = getStudioGoogleAuth();
  const env = process.env;
  if (!auth || env.AFTERCUT_STUDIO_BYOK !== "approved-ordinary-local-v1" ||
      env.AFTERCUT_STUDIO_BYOK_PROJECT !== auth.supabaseUrl) return null;
  const host = "db." + new URL(auth.supabaseUrl).hostname;
  const writer = database(env.AFTERCUT_STUDIO_VAULT_WRITER_URL, host, "aftercut_studio_writer_login");
  const executor = database(env.AFTERCUT_STUDIO_VAULT_EXECUTOR_URL, host, "aftercut_studio_executor_login");
  const raw = env.AFTERCUT_STUDIO_VAULT_KEY ?? "";
  const version = env.AFTERCUT_STUDIO_VAULT_KEY_VERSION ?? "";
  if (!writer || !executor || writer.password === executor.password || !/^[A-Za-z0-9_-]{43}$/u.test(raw) ||
      !/^[A-Za-z][A-Za-z0-9_-]{1,19}$/u.test(version)) return null;
  const bytes = Buffer.from(raw, "base64url");
  if (bytes.length !== 32 || bytes.toString("base64url") !== raw) return null;
  const material = createSecretKey(bytes);
  bytes.fill(0);
  const identity = createHash("sha256").update(JSON.stringify([host, writer.href, executor.href, version, raw])).digest("hex");
  return { host, writer, executor, identity, keyring: { version, material } };
}

type Configuration = NonNullable<ReturnType<typeof configuration>>;
let runtime: { identity: string; handler: ReturnType<typeof createOrdinaryByokReview> } | undefined;
type SelectedKey = Pick<Parameters<OrdinaryByokReviewPorts["checkExactRoute"]>[0], "actor" | "selection" | "version">;

type PermitResult = { policy: z.infer<typeof connectionPolicy> } |
  { reason: "approval-required" | "approval-expired" | "approval-invalid" };

function assessPermit({ actor, selection }: SelectedKey): PermitResult {
  const env = process.env;
  const raw = env.AFTERCUT_STUDIO_BYOK_PERMITS;
  if (!isCurrentStudioVaultActor(actor) || env.AFTERCUT_STUDIO_BYOK_SEND !== "approved-exact-grants-v2" || !raw)
    return { reason: "approval-required" };
  if (raw.length > 24_576) return { reason: "approval-invalid" };
  try {
    const permits = permitList.safeParse(JSON.parse(raw));
    if (!permits.success) return { reason: "approval-invalid" };
    const policy = permits.data.find(row => row.accountId === actor.accountId &&
      row.policy.selection.provider === selection.provider && row.policy.selection.model === selection.model)?.policy;
    if (!policy) return { reason: "approval-required" };
    if ("renewal" in policy) return { policy };
    const now = new Date();
    const remaining = Date.parse(policy.expiresAt) - now.getTime();
    if (remaining <= 0) return { reason: "approval-expired" };
    if (!Number.isFinite(remaining) || remaining > 3_600_000 || policy.expiresAt.slice(0, 10) !== now.toISOString().slice(0, 10))
      return { reason: "approval-invalid" };
    return { policy };
  } catch {
    return { reason: "approval-invalid" };
  }
}

function permitFor(key: SelectedKey) {
  const outcome = assessPermit(key);
  return "policy" in outcome ? outcome.policy : null;
}

const catalogTimedOut = (signal?: AbortSignal | null) =>
  signal?.aborted && signal.reason instanceof DOMException && signal.reason.name === "TimeoutError";

function pool(address: URL, hostname: string) {
  return postgres(address.toString(), {
    ssl: { rejectUnauthorized: true, servername: hostname },
    prepare: false, max: 2, connect_timeout: 5, idle_timeout: 20, onnotice: () => {},
  });
}

async function actorScope(sql: TransactionSql, actor: OrdinaryVaultActor, side: "write" | "execute") {
  if (!isCurrentStudioVaultActor(actor)) throw new Error("Expired ordinary session");
  if (side === "write") await sql`set local role aftercut_studio_vault_writer`;
  else await sql`set local role aftercut_studio_vault_executor`;
  const role = side === "write" ? "aftercut_studio_vault_writer" : "aftercut_studio_vault_executor";
  const login = side === "write" ? "aftercut_studio_writer_login" : "aftercut_studio_executor_login";
  const otherRole = side === "write" ? "aftercut_studio_vault_executor" : "aftercut_studio_vault_writer";
  const roleCheck = await sql<{ valid: boolean }[]>`select not rolsuper and not rolbypassrls and
    session_user::text = ${login} and current_user::text = ${role}
    and not pg_catalog.pg_has_role(session_user,${otherRole}::name,'MEMBER')
    and not pg_catalog.has_table_privilege(current_user,'aftercut_studio_vault_private.credentials_v1','DELETE')
    and case when ${side} = 'write' then
      not pg_catalog.has_column_privilege(current_user,'aftercut_studio_vault_private.credentials_v1','ciphertext','SELECT')
      and not pg_catalog.has_column_privilege(current_user,'aftercut_studio_vault_private.credentials_v1','nonce','SELECT')
      and not pg_catalog.has_column_privilege(current_user,'aftercut_studio_vault_private.credentials_v1','tag','SELECT')
      else not pg_catalog.has_any_column_privilege(current_user,'aftercut_studio_vault_private.credentials_v1','UPDATE')
      and not pg_catalog.has_any_column_privilege(current_user,'aftercut_studio_vault_private.credentials_v1','INSERT')
    end as valid from pg_catalog.pg_roles where rolname = current_user`;
  if (!roleCheck[0]?.valid) throw new Error("Ordinary vault role not qualified");
  await sql`select pg_catalog.set_config('statement_timeout','4000',true), pg_catalog.set_config('lock_timeout','1500',true),
    pg_catalog.set_config('aftercut.studio_vault_account',${actor.accountId},true)`;
}

async function lockPair(sql: TransactionSql, actor: OrdinaryVaultActor, provider: string) {
  await sql`select pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(${"aftercut:ordinary-vault:" + actor.accountId + ":" + provider},0))`;
}

async function readForExecutor(sql: TransactionSql, request: SelectedKey, cfg: Configuration) {
  const { actor, selection, version } = request;
  await actorScope(sql, actor, "execute");
  await lockPair(sql, actor, selection.provider);
  await sql`select pg_catalog.set_config('aftercut.studio_vault_provider',${selection.provider},true),
    pg_catalog.set_config('aftercut.studio_vault_version',${String(version)},true)`;
  const rows = await sql`select key_version, nonce, ciphertext, tag from aftercut_studio_vault_private.credentials_v1
    where account_id = ${actor.accountId}::uuid and provider = ${selection.provider} and version = ${version} and not removed`;
  return rows.length === 1 ? openOrdinarySavedKey(actor, selection.provider, version, rows[0], cfg.keyring) : null;
}

function matches(key: string, digest: string) {
  return timingSafeEqual(createHash("sha256").update(key).digest(), Buffer.from(digest, "hex"));
}

function configuredPorts(cfg: Configuration): OrdinaryByokReviewPorts {
  const writer = pool(cfg.writer, cfg.host);
  const executor = pool(cfg.executor, cfg.host);
  const nextCheck = new Map<string, number>();
  return {
    availableProviders: ordinaryProvider.options, keyring: cfg.keyring,
    readMetadata: actor => writer.begin(async sql => {
      await actorScope(sql, actor, "write");
      return sql`select account_id, provider, version, removed, key_version from aftercut_studio_vault_private.credentials_v1
        where account_id = ${actor.accountId}::uuid`;
    }),
    compareAndWrite: op => writer.begin(async sql => {
      await actorScope(sql, op.actor, "write");
      await lockPair(sql, op.actor, op.provider);
      if (!isCurrentStudioVaultActor(op.actor)) return { status: "stale" } as const;
      const { envelope: e, provider, nextVersion, expectedVersion } = op;
      const account = op.actor.accountId;
      const rows = expectedVersion === null ? await sql`insert into aftercut_studio_vault_private.credentials_v1
        (account_id, provider, version, removed, key_version, nonce, ciphertext, tag)
        values (${account}::uuid, ${provider}, ${nextVersion}, ${!e}, ${e?.key_version ?? null}, ${e?.nonce ?? null}, ${e?.ciphertext ?? null}, ${e?.tag ?? null})
        on conflict (account_id,provider) do nothing returning account_id, provider, version, removed, key_version`
        : await sql`update aftercut_studio_vault_private.credentials_v1 set version = ${nextVersion},
          removed = ${!e}, key_version = ${e?.key_version ?? null}, nonce = ${e?.nonce ?? null}, ciphertext = ${e?.ciphertext ?? null}, tag = ${e?.tag ?? null}
          where account_id = ${account}::uuid and provider = ${provider} and version = ${expectedVersion}
          returning account_id, provider, version, removed, key_version`;
      return rows.length === 1 ? { status: "stored", row: rows[0] } as const : { status: "stale" } as const;
    }),
    async checkExactRoute(request, signal) {
      const initial = assessPermit(request);
      if ("reason" in initial) return initial.reason;
      if (!request.stillBound() || signal.aborted) return "catalog-unavailable";
      const { policy: permit } = initial;
      const now = Date.now();
      for (const [id, deadline] of nextCheck) if (deadline <= now) nextCheck.delete(id);
      const checkId = request.actor.accountId + ":" + request.selection.provider;
      if (nextCheck.has(checkId) || nextCheck.size >= 64) return "check-cooldown";
      nextCheck.set(checkId, now + 10_000);
      const approvedPolicy = JSON.stringify(permit);
      const policyChanged = () => {
        const current = assessPermit(request);
        return "reason" in current ? current.reason :
          JSON.stringify(current.policy) === approvedPolicy ? null : "approval-required";
      };
      let key: Awaited<ReturnType<typeof readForExecutor>>;
      try { key = await executor.begin(sql => readForExecutor(sql, request, cfg)); }
      catch { return "key-unavailable"; }
      const beforeCatalog = policyChanged();
      if (beforeCatalog) return beforeCatalog;
      if (!request.stillBound() || signal.aborted) return "catalog-unavailable";
      if (!key) return "key-unavailable";
      if (!matches(key, permit.keyFingerprint)) return "key-mismatch";
      let catalogIssue: OrdinaryReadinessReason = "model-not-verified";
      let catalogSignal: AbortSignal | null | undefined;
      // Preserve provider adapter, host, deadline, bound form and policy. We
      // record only finite outcomes, never provider bodies, URLs or headers.
      const guardedFetch: typeof fetch = async (input, init) => {
        catalogSignal = init?.signal;
        if (!request.stillBound() || signal.aborted || policyChanged() || catalogSignal?.aborted)
          return new Response(null, { status: 403 });
        try {
          const response = await fetch(input, init);
          if (response.status === 401 || response.status === 403) catalogIssue = "catalog-refused";
          else if (response.status === 429) catalogIssue = "catalog-rate-limited";
          else if (!response.ok || response.redirected) catalogIssue = "catalog-unavailable";
          return response;
        } catch (error) {
          catalogIssue = catalogTimedOut(catalogSignal) ? "catalog-timeout" : "catalog-unavailable";
          throw error;
        }
      };
      const listed = await catalogListsQualifiedModel({
        ...request.selection, key, ...(permit.openRouter ? { endpoint: permit.openRouter.endpoint } : {}),
      }, signal, guardedFetch);
      const afterCatalog = policyChanged();
      if (afterCatalog) return afterCatalog;
      if (catalogTimedOut(catalogSignal)) return "catalog-timeout";
      if (!request.stillBound() || signal.aborted) return "catalog-unavailable";
      return listed ? true : catalogIssue;
    },
    async dispatchOnce(attempt) {
      const policy = permitFor(attempt);
      if (!policy || attempt.signal.aborted) return null;
      // Compare the original server configuration on every revocation check.
      // Only the adapter receives a short lease for this specific dispatch.
      let lease: z.infer<typeof qualification>;
      if ("renewal" in policy) {
        const { renewal, ...grant } = policy;
        if (renewal !== "verified-direct-byok-v1") return null;
        const now = Date.now();
        const midnight = new Date(now).setUTCHours(24, 0, 0, 0);
        lease = { ...grant, expiresAt: new Date(Math.min(now + 60_000, midnight - 1)).toISOString() };
      } else {
        lease = policy;
      }
      const prepared = prepareProviderAttempt(attempt.selection, attempt.input, lease);
      if (!prepared) return null;
      const key = await executor.begin(async sql => {
        const owned = await readForExecutor(sql, attempt, cfg);
        if (!owned || !matches(owned, policy.keyFingerprint) || attempt.input.topic.includes(owned) ||
            attempt.signal.aborted || !permitFor(attempt)) return null;
        await sql`select pg_catalog.set_config('aftercut.studio_admission_protocol','exact-grant-v2',true)`;
        const admitted = await sql`insert into aftercut_studio_vault_private.dispatch_admissions_v1
          (account_id, provider, version, grant_id)
          values (${attempt.actor.accountId}::uuid, ${attempt.selection.provider}, ${attempt.version}, ${attempt.grantId})
          on conflict (grant_id) do nothing returning grant_id`;
        return admitted.length === 1 ? owned : null;
      });
      // begin() resolves after commit. A timeout, failed COMMIT, or provider
      // ambiguity is never retried and never refunds an admission.
      if (!key || attempt.signal.aborted || JSON.stringify(permitFor(attempt)) !== JSON.stringify(policy)) return null;
      const received = await callPreparedProviderOnce(prepared, key, attempt.signal,
        () => !attempt.signal.aborted && JSON.stringify(permitFor(attempt)) === JSON.stringify(policy));
      if (received.state !== "valid" || received.adapter.provider !== attempt.selection.provider ||
          received.adapter.model !== attempt.selection.model) return null;
      const account = { scope: "account", id: attempt.actor.accountId } as const;
      const projectId = randomUUID(), revision = randomUUID(), timestamp = new Date().toISOString();
      return exchangeRelease({
        schemaVersion: 1, projectId, expectedRevision: revision, mode: "quick",
        input: attempt.input, selection: attempt.selection,
      }, {
        session: account, project: { id: projectId, owner: account, revision, createdAt: timestamp, updatedAt: timestamp },
        requestId: attempt.requestId, contextId: randomUUID(), contextVersion: 1,
        kitId: randomUUID(), generationId: randomUUID(),
      }, async () => received.adapter);
    },
  };
}

// Page render does not create a pool or attempt a connection. Static builds
// and present ordinary installations are unavailable without separate opt-in.
export function ordinaryByokConfigured() {
  const cfg = configuration();
  return Boolean(cfg && (!runtime || runtime.identity === cfg.identity));
}

export function ordinaryByokEndpoint() {
  const cfg = configuration();
  if (!cfg || (runtime && runtime.identity !== cfg.identity)) return createOrdinaryByokReview();
  runtime ??= { identity: cfg.identity, handler: createOrdinaryByokReview(configuredPorts(cfg)) };
  return runtime.handler;
}
