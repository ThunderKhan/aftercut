import "server-only";

import { createHmac, timingSafeEqual } from "node:crypto";
import { z } from "zod";

import { isVerifiedVaultOwner, type VerifiedVaultOwner } from "@/server/auth/verified-owner";
import { readBoundedJson } from "@/server/byok/json-body";
import {
  credentialAccountStamp, credentialExpectedVersion, credentialListResponse, credentialProvider,
  type CredentialMeta, type CredentialProvider,
} from "@/services/credentials/contract";

import { credentialKeyVersion, getVaultConfig, type VaultConfig } from "./config";
import { fingerprintCredential, openCredential, sealCredential } from "./encryption";

const catalogSize = 8;
const table = "/rest/v1/credentials_v1";
const dataSchema = "aftercut_vault";
const publicColumns = "owner_id,provider,version,updated_at,removed,fingerprint,key_version";
const sealedColumns = publicColumns + ",nonce,ciphertext,tag";

const catalogRow = z.strictObject({
  owner_id: z.uuid(),
  provider: credentialProvider,
  version: credentialExpectedVersion,
  updated_at: z.iso.datetime({ offset: true }),
  removed: z.boolean(),
  fingerprint: z.string().regex(/^[a-f0-9]{16}$/u).nullable(),
  key_version: credentialKeyVersion.nullable(),
}).refine(row => row.removed ? row.fingerprint === null && row.key_version === null :
  row.fingerprint !== null && row.key_version !== null);

const envelopeRow = z.strictObject({
  owner_id: z.uuid(),
  provider: credentialProvider,
  version: credentialExpectedVersion,
  updated_at: z.iso.datetime({ offset: true }),
  removed: z.literal(false),
  fingerprint: z.string().regex(/^[a-f0-9]{16}$/u),
  key_version: credentialKeyVersion,
  nonce: z.string().length(16),
  ciphertext: z.string().min(22).max(683),
  tag: z.string().length(22),
});
type CatalogRow = z.infer<typeof catalogRow>;
type VaultResult<T> = { state: "ok"; value: T } | { state: "stale" | "unavailable" };

function accountStamp(owner: VerifiedVaultOwner, config: VaultConfig) {
  return createHmac("sha256", config.fingerprintKey).update(JSON.stringify([
    "aftercut-vault-session-v1", owner.supabaseUrl, owner.ownerId, owner.authSessionId,
  ])).digest("hex").slice(0, 32);
}

export function matchesCredentialAccount(owner: VerifiedVaultOwner, config: VaultConfig, provided: string) {
  return isVerifiedVaultOwner(owner) && owner.supabaseUrl === config.auth.supabaseUrl &&
    credentialAccountStamp.safeParse(provided).success &&
    timingSafeEqual(Buffer.from(accountStamp(owner, config), "hex"), Buffer.from(provided, "hex"));
}

function metadata(config: VaultConfig, row: CatalogRow): CredentialMeta | null {
  if (row.removed || row.fingerprint === null || row.key_version === null) return null;
  return {
    provider: row.provider,
    status: config.providers.includes(row.provider) && config.keys.has(row.key_version) ? "configured" : "disabled",
    fingerprint: row.fingerprint,
    version: row.version,
    updatedAt: new Date(row.updated_at).toISOString(),
  };
}

async function storage(
  config: VaultConfig,
  owner: VerifiedVaultOwner,
  select: string,
  method: "GET" | "POST" | "PATCH",
  scope?: Readonly<{ provider: CredentialProvider; version?: number; active?: boolean }>,
  body?: Record<string, string | number | boolean | null>,
): Promise<VaultResult<unknown>> {
  if (!isVerifiedVaultOwner(owner) || owner.supabaseUrl !== config.auth.supabaseUrl) return { state: "unavailable" };
  const target = new URL(table, owner.supabaseUrl);
  target.searchParams.set("select", select);
  if (method !== "POST") {
    target.searchParams.set("owner_id", "eq." + owner.ownerId);
    if (scope) {
      target.searchParams.set("provider", "eq." + scope.provider);
      if (scope.version !== undefined) target.searchParams.set("version", "eq." + scope.version);
      if (scope.active) target.searchParams.set("removed", "eq.false");
    }
  }
  const signal = AbortSignal.timeout(6_000);
  try {
    const response = await fetch(target, {
      method,
      cache: "no-store",
      redirect: "error",
      signal,
      headers: {
        Accept: "application/json",
        "Accept-Profile": dataSchema,
        "Content-Type": "application/json",
        "Content-Profile": dataSchema,
        apikey: config.supabaseSecret,
        ...(method === "GET" ? {} : { Prefer: "return=representation" }),
      },
      ...(body ? { body: JSON.stringify(body) } : {}),
    });
    if (!response.ok) {
      void response.body?.cancel().catch(() => {});
      return { state: response.status === 409 && method === "POST" ? "stale" : "unavailable" };
    }
    const result = await readBoundedJson(response, 16_384, signal);
    return result === null ? { state: "unavailable" } : { state: "ok", value: result };
  } catch {
    return { state: "unavailable" };
  }
}

export async function listOwnedCredentials(
  owner: VerifiedVaultOwner,
  config: VaultConfig,
): Promise<VaultResult<z.infer<typeof credentialListResponse>>> {
  const result = await storage(config, owner, publicColumns, "GET");
  if (result.state !== "ok") return result;
  const parsed = z.array(catalogRow).max(catalogSize).safeParse(result.value);
  if (!parsed.success || parsed.data.some(row => row.owner_id !== owner.ownerId) ||
      new Set(parsed.data.map(row => row.provider)).size !== parsed.data.length) return { state: "unavailable" };

  const credentials: CredentialMeta[] = [];
  const versions: Partial<Record<CredentialProvider, number>> = {};
  for (const row of parsed.data) {
    versions[row.provider] = row.version;
    const meta = metadata(config, row);
    if (meta) credentials.push(meta);
  }
  return { state: "ok", value: {
    schemaVersion: 1, ok: true, configured: true, accountStamp: accountStamp(owner, config),
    availableProviders: [...config.providers], credentials, versions,
  } };
}

export async function saveOwnedCredential(
  owner: VerifiedVaultOwner,
  config: VaultConfig,
  provider: CredentialProvider,
  key: string,
  expectedVersion: number | null,
): Promise<VaultResult<CredentialMeta>> {
  if (!config.providers.includes(provider)) return { state: "unavailable" };
  const version = (expectedVersion ?? 0) + 1;
  if (!credentialExpectedVersion.safeParse(version).success) return { state: "stale" };

  const binding = { owner: owner.ownerId, origin: owner.supabaseUrl, provider, version };
  const sealed = sealCredential(config, binding, key);
  if (!sealed) return { state: "unavailable" };
  const body = {
    version, removed: false, fingerprint: fingerprintCredential(config, binding, key),
    updated_at: new Date().toISOString(),
    key_version: sealed.keyVersion, nonce: sealed.nonce, ciphertext: sealed.ciphertext, tag: sealed.tag,
  };
  const result = expectedVersion === null
    ? await storage(config, owner, publicColumns, "POST", undefined, { ...body, owner_id: owner.ownerId, provider })
    : await storage(config, owner, publicColumns, "PATCH", { provider, version: expectedVersion }, body);

  if (result.state !== "ok") return result;
  const rows = z.array(catalogRow).max(1).safeParse(result.value);
  if (!rows.success) return { state: "unavailable" };
  const row = rows.data[0];
  if (!row) return { state: "stale" };
  if (row.owner_id !== owner.ownerId || row.provider !== provider || row.version !== version) return { state: "unavailable" };
  const resultMeta = metadata(config, row);
  return resultMeta ? { state: "ok", value: resultMeta } : { state: "unavailable" };
}

export async function removeOwnedCredential(
  owner: VerifiedVaultOwner,
  config: VaultConfig,
  provider: CredentialProvider,
  expectedVersion: number,
): Promise<VaultResult<null>> {
  const version = expectedVersion + 1;
  if (!credentialExpectedVersion.safeParse(version).success) return { state: "stale" };
  const result = await storage(config, owner, publicColumns, "PATCH", {
    provider, version: expectedVersion, active: true,
  }, {
    version, removed: true, fingerprint: null, key_version: null,
    nonce: null, ciphertext: null, tag: null, updated_at: new Date().toISOString(),
  });
  if (result.state !== "ok") return result;
  const rows = z.array(catalogRow).max(1).safeParse(result.value);
  if (!rows.success) return { state: "unavailable" };
  const row = rows.data[0];
  if (!row) return { state: "stale" };
  return row.owner_id === owner.ownerId && row.provider === provider && row.version === version && row.removed
    ? { state: "ok", value: null } : { state: "unavailable" };
}

/** Server-only connector seam. Never call this from a metadata or key settings route. */
export async function readOwnedCredential(
  owner: VerifiedVaultOwner,
  provider: CredentialProvider,
  expectedVersion: number,
  expectedAccountStamp: string,
): Promise<{ key: string; version: number } | null> {
  if (!isVerifiedVaultOwner(owner) || !credentialExpectedVersion.safeParse(expectedVersion).success) return null;
  const config = getVaultConfig();
  if (!config?.providers.includes(provider) || !matchesCredentialAccount(owner, config, expectedAccountStamp)) return null;
  const result = await storage(config, owner, sealedColumns, "GET", { provider, version: expectedVersion, active: true });
  if (result.state !== "ok") return null;
  const rows = z.array(envelopeRow).length(1).safeParse(result.value);
  const row = rows.success ? rows.data[0] : undefined;
  if (!row || row.owner_id !== owner.ownerId || row.provider !== provider || row.version !== expectedVersion) return null;
  const key = openCredential(config, { owner: owner.ownerId, origin: owner.supabaseUrl, provider, version: expectedVersion }, {
    keyVersion: row.key_version, nonce: row.nonce, ciphertext: row.ciphertext, tag: row.tag,
  });
  return key === null ? null : { key, version: expectedVersion };
}
