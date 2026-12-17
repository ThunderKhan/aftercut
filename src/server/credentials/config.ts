import "server-only";

import { createSecretKey, type KeyObject } from "node:crypto";
import { z } from "zod";

import { getPreviewAuth, type PreviewAuth } from "@/server/auth/config";
import { credentialProvider, type CredentialProvider } from "@/services/credentials/contract";

const secretFormat = /^sb_secret_[A-Za-z0-9_-]{16,192}$/u;
const keyFormat = /^[A-Za-z0-9_-]{43}$/u;
export const credentialKeyVersion = z.string().regex(/^[A-Za-z][A-Za-z0-9_-]{1,19}$/u);
const ring = z.strictObject({
  active: credentialKeyVersion,
  keys: z.record(credentialKeyVersion, z.string().regex(keyFormat)),
}).refine(value => Object.keys(value.keys).length >= 1 && Object.keys(value.keys).length <= 4 &&
  Object.hasOwn(value.keys, value.active));

const storageCandidates = new Set<CredentialProvider>(["xai", "google", "openrouter", "groq"]);

export type VaultConfig = Readonly<{
  auth: PreviewAuth;
  supabaseSecret: string;
  active: string;
  keys: ReadonlyMap<string, KeyObject>;
  fingerprintKey: KeyObject;
  providers: readonly CredentialProvider[];
}>;

function keyObject(value: string | undefined) {
  if (!value || !keyFormat.test(value)) return null;
  const bytes = Buffer.from(value, "base64url");
  try {
    return bytes.length === 32 && bytes.toString("base64url") === value ? createSecretKey(bytes) : null;
  } finally {
    bytes.fill(0);
  }
}

export function getVaultConfig(): VaultConfig | null {
  // Current auth is loopback-only. Store keys only through the dedicated
  // verified local runner; never on a normal dev/LAN listener or hosted build.
  if (process.env.NODE_ENV !== "development" || process.env.AFTERCUT_CREDENTIAL_VAULT !== "owner-preview-v1" ||
      process.env.AFTERCUT_BYOK_BOUND_PID !== String(process.pid)) return null;
  const auth = getPreviewAuth();
  const secret = process.env.AFTERCUT_VAULT_SUPABASE_SECRET;
  const source = process.env.AFTERCUT_VAULT_MASTER_KEYS;
  const selected = process.env.AFTERCUT_VAULT_PROVIDERS;
  if (!auth || !secret || !secretFormat.test(secret) || !source || source.length > 1_024 ||
      (selected !== undefined && selected.length > 100)) return null;
  const fingerprintKey = keyObject(process.env.AFTERCUT_VAULT_FINGERPRINT_KEY);
  if (!fingerprintKey) return null;
  try {
    const parsed = ring.safeParse(JSON.parse(source));
    if (!parsed.success) return null;
    const keys = new Map<string, KeyObject>();
    for (const [version, value] of Object.entries(parsed.data.keys)) {
      const material = keyObject(value);
      if (!material || material.equals(fingerprintKey) ||
          Array.from(keys.values()).some(existing => existing.equals(material))) return null;
      keys.set(version, material);
    }
    const providerList = z.array(credentialProvider).max(storageCandidates.size).safeParse(selected ? selected.split(",") : []);
    if (!providerList.success || providerList.data.some(provider => !storageCandidates.has(provider)) ||
        new Set(providerList.data).size !== providerList.data.length) return null;
    return { auth, supabaseSecret: secret, active: parsed.data.active, keys, fingerprintKey, providers: providerList.data };
  } catch {
    return null;
  }
}
