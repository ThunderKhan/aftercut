import "server-only";

import { createHash, createSecretKey, randomUUID } from "node:crypto";
import postgres, { type TransactionSql } from "postgres";

import { getStudioGoogleAuth } from "@/server/auth/config";
import { callPreparedProviderOnce, preparePersonalAttempt } from "@/server/byok/provider-adapters";
import { reviewedOpenRouterRoute } from "@/services/generation/provider-catalog";
import { catalogListsQualifiedModel } from "@/server/byok/model-catalog";
import { ordinaryProvider } from "@/services/credentials/ordinary-provider";
import type { OrdinaryReadinessReason } from "@/services/credentials/ordinary-readiness";
import { exchangeRelease } from "@/services/release-contract";

import { createOrdinaryByokReview, type OrdinaryByokReviewPorts, type OrdinaryVaultActor } from "./studio-byok-review";
import { hostedConfig, hostedPorts } from "./hosted-keys";
import { openOrdinarySavedKey } from "./studio-vault-reader";
import { isCurrentStudioVaultActor } from "./studio-vault-review";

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

// The deployment must support durable admissions. Personal keys never need
// an operator-issued per-account, per-key or per-model permit.
function personalSendingEnabled({ actor, selection }: SelectedKey) {
  return isCurrentStudioVaultActor(actor) && process.env.AFTERCUT_STUDIO_BYOK_SEND === "approved-exact-grants-v2" &&
    ordinaryProvider.safeParse(selection.provider).success;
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

function configuredPorts(cfg: Configuration): OrdinaryByokReviewPorts {
  const writer = pool(cfg.writer, cfg.host);
  const executor = pool(cfg.executor, cfg.host);
  const nextCheck = new Map<string, { until: number; verified: boolean }>();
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
      if (!personalSendingEnabled(request) || !request.stillBound() || signal.aborted) return "catalog-unavailable";
      const now = Date.now();
      for (const [id, deadline] of nextCheck) if (deadline.until <= now) nextCheck.delete(id);
      const checkId = JSON.stringify([request.actor.accountId, request.selection, request.version]);
      // Moving from Settings to Studio issues a new form-bound grant. Reuse
      // only the catalog result for this same account, pair and key version.
      const recent = nextCheck.get(checkId);
      if (recent?.verified) return true;
      if (recent || nextCheck.size >= 64) return "check-cooldown";
      const check = { until: now + 10_000, verified: false };
      nextCheck.set(checkId, check);
      let key: Awaited<ReturnType<typeof readForExecutor>>;
      try { key = await executor.begin(sql => readForExecutor(sql, request, cfg)); }
      catch { return "key-unavailable"; }
      if (!personalSendingEnabled(request) || !request.stillBound() || signal.aborted) return "catalog-unavailable";
      if (!key) return "key-unavailable";
      let catalogIssue: OrdinaryReadinessReason = "model-not-verified";
      let catalogSignal: AbortSignal | null | undefined;
      // Preserve provider adapter, host, deadline, bound form and policy. We
      // record only finite outcomes, never provider bodies, URLs or headers.
      const guardedFetch: typeof fetch = async (input, init) => {
        catalogSignal = init?.signal;
        if (!request.stillBound() || signal.aborted || !personalSendingEnabled(request) || catalogSignal?.aborted)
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
        ...request.selection, key, ...(request.selection.provider === "openrouter" ? { endpoint: reviewedOpenRouterRoute.endpoint } : {}),
      }, signal, guardedFetch);
      if (!personalSendingEnabled(request)) return "catalog-unavailable";
      if (catalogTimedOut(catalogSignal)) return "catalog-timeout";
      if (!request.stillBound() || signal.aborted) return "catalog-unavailable";
      check.verified = listed;
      return listed ? true : catalogIssue;
    },
    async dispatchOnce(attempt) {
      const active = () => !attempt.signal.aborted && personalSendingEnabled(attempt);
      if (!active()) return null;
      const admission = await executor.begin(async sql => {
        const owned = await readForExecutor(sql, attempt, cfg);
        if (!owned || attempt.input.topic.includes(owned) || !active()) return null;
        const prepared = preparePersonalAttempt(attempt.selection, attempt.input, owned);
        if (!prepared) return null;
        await sql`select pg_catalog.set_config('aftercut.studio_admission_protocol','exact-grant-v2',true)`;
        const admitted = await sql`insert into aftercut_studio_vault_private.dispatch_admissions_v1
          (account_id, provider, version, grant_id)
          values (${attempt.actor.accountId}::uuid, ${attempt.selection.provider}, ${attempt.version}, ${attempt.grantId})
          on conflict (grant_id) do nothing returning grant_id`;
        return admitted.length === 1 ? { owned, prepared } : null;
      });
      // begin() resolves after commit. A timeout, failed COMMIT, or provider
      // ambiguity is never retried and never refunds an admission.
      if (!admission || !active()) return null;
      const received = await callPreparedProviderOnce(admission.prepared, admission.owned, attempt.signal, active);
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
  if (process.env.NODE_ENV === "production") return Boolean(hostedConfig());
  const cfg = configuration();
  return Boolean(cfg && (!runtime || runtime.identity === cfg.identity));
}

export function ordinaryByokEndpoint() {
  if (process.env.NODE_ENV === "production") {
    const config = hostedConfig();
    return createOrdinaryByokReview(config ? hostedPorts(config) : undefined);
  }
  const cfg = configuration();
  if (!cfg || (runtime && runtime.identity !== cfg.identity)) return createOrdinaryByokReview();
  runtime ??= { identity: cfg.identity, handler: createOrdinaryByokReview(configuredPorts(cfg)) };
  return runtime.handler;
}
