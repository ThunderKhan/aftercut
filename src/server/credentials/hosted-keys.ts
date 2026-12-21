import "server-only";

import { createSecretKey, randomUUID } from "node:crypto";
import { getPublicGooglePasswordAuth, productionOrigin } from "@/server/auth/config";
import { catalogListsQualifiedModel } from "@/server/byok/model-catalog";
import { callPreparedProviderOnce, preparePersonalAttempt } from "@/server/byok/provider-adapters";
import { ordinaryProvider } from "@/services/credentials/ordinary-provider";
import { reviewedOpenRouterRoute } from "@/services/generation/provider-catalog";
import { exchangeRelease } from "@/services/release-contract";
import type { OrdinaryByokReviewPorts, OrdinaryVaultActor } from "./studio-byok-review";
import { hostedBearer, isCurrentStudioVaultActor } from "./studio-vault-review";
import { openOrdinarySavedKey } from "./studio-vault-reader";

export function hostedConfig() {
  const auth = getPublicGooglePasswordAuth();
  const key = process.env.AFTERCUT_HOSTED_VAULT_KEY ?? "";
  const secret = process.env.AFTERCUT_HOSTED_RPC_SECRET ?? "";
  if (process.env.NODE_ENV !== "production" || auth?.origin !== productionOrigin ||
      !/^[A-Za-z0-9_-]{43}$/u.test(key) || !/^[A-Za-z0-9_-]{43}$/u.test(secret) || key === secret) return null;
  return { auth, secret, keyring: { version: "hosted1", material: createSecretKey(Buffer.from(key, "base64url")) } };
}

// One instance per HTTP request. Only the authenticated RPC holds cross-request state.
export function hostedPorts(config: NonNullable<ReturnType<typeof hostedConfig>>): OrdinaryByokReviewPorts {
  const { auth, secret, keyring } = config;
  let stamp = "";
  let metadata: unknown;
  let admitted: unknown;
  async function rpc(actor: OrdinaryVaultActor, op: string, fields: object = {}) {
    const token = hostedBearer(actor);
    if (!token || actor.projectUrl !== auth.supabaseUrl) throw new Error("Expired session");
    const response = await fetch(auth.supabaseUrl + "/rest/v1/rpc/aftercut_keys_v1", {
      method: "POST", cache: "no-store", redirect: "error", signal: AbortSignal.timeout(3500),
      headers: { apikey: auth.key, authorization: "Bearer " + token,
        "x-aftercut-server": secret, "content-type": "application/json" },
      body: JSON.stringify({ op, args: { ...fields, stamp, owner: actor.accountId, session: actor.sessionId } }),
    });
    if (!response.ok || !isCurrentStudioVaultActor(actor)) throw new Error("Vault unavailable");
    return await response.json() as unknown;
  }
  return {
    availableProviders: ordinaryProvider.options, keyring,
    hosted: {
      async bind(actor, value, start) {
        stamp = value;
        metadata = await rpc(actor, start ? "status" : "metadata");
        return Array.isArray(metadata);
      },
      async issue({ actor, selection, version }, revision) {
        return await rpc(actor, "issue", { ...selection, version, revision }) === true;
      },
      async consume({ actor, selection, version }, revision) {
        admitted = await rpc(actor, "consume", { ...selection, version, revision });
        return Boolean(admitted);
      },
    },
    async readMetadata() { return metadata; },
    async compareAndWrite({ actor, provider, expectedVersion, envelope }) {
      const row = await rpc(actor, "write", { provider, version: expectedVersion, envelope });
      return row ? { status: "stored", row } : { status: "stale" };
    },
    async checkExactRoute({ actor, selection, version, stillBound }, signal) {
      const raw = await rpc(actor, "check", { provider: selection.provider, version });
      const key = openOrdinarySavedKey(actor, selection.provider, version, raw, keyring);
      if (!key || !stillBound()) return "key-unavailable";
      const listed = await catalogListsQualifiedModel({
        ...selection, key, ...(selection.provider === "openrouter" ? { endpoint: reviewedOpenRouterRoute.endpoint } : {}),
      }, signal, (input, init) => stillBound() ? fetch(input, init) : Promise.reject(new Error("Expired")));
      return listed && stillBound() ? true : "model-not-verified";
    },
    async dispatchOnce(attempt) {
      const active = () => !attempt.signal.aborted && isCurrentStudioVaultActor(attempt.actor);
      const owned = openOrdinarySavedKey(attempt.actor, attempt.selection.provider, attempt.version, admitted, keyring);
      admitted = undefined;
      if (!owned || attempt.input.topic.includes(owned) || !active()) return null;
      const prepared = preparePersonalAttempt(attempt.selection, attempt.input, owned);
      if (!prepared) return null;
      const received = await callPreparedProviderOnce(prepared, owned, attempt.signal, active);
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
