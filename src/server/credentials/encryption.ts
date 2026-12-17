import "server-only";

import { createCipheriv, createDecipheriv, createHmac, randomBytes } from "node:crypto";

import { credentialKey, type CredentialProvider } from "@/services/credentials/contract";

import type { VaultConfig } from "./config";

type Binding = Readonly<{ owner: string; origin: string; provider: CredentialProvider; version: number }>;
export type Envelope = Readonly<{ keyVersion: string; nonce: string; ciphertext: string; tag: string }>;

function additionalData(binding: Binding, keyVersion: string) {
  return Buffer.from(JSON.stringify([
    "aftercut-provider-key-v1", binding.origin, binding.owner, binding.provider, binding.version, keyVersion,
  ]), "utf8");
}

export function fingerprintCredential(config: VaultConfig, binding: Binding, key: string) {
  return createHmac("sha256", config.fingerprintKey)
    .update(JSON.stringify(["aftercut-key-fingerprint-v1", binding.origin, binding.owner, binding.provider, key]))
    .digest("hex").slice(0, 16);
}

export function sealCredential(config: VaultConfig, binding: Binding, key: string): Envelope | null {
  const active = config.keys.get(config.active);
  if (!active || !credentialKey.safeParse(key).success) return null;
  const nonce = randomBytes(12);
  const bytes = Buffer.from(key, "utf8");
  try {
    const cipher = createCipheriv("aes-256-gcm", active, nonce, { authTagLength: 16 });
    cipher.setAAD(additionalData(binding, config.active));
    const ciphertext = Buffer.concat([cipher.update(bytes), cipher.final()]);
    return {
      keyVersion: config.active,
      nonce: nonce.toString("base64url"),
      ciphertext: ciphertext.toString("base64url"),
      tag: cipher.getAuthTag().toString("base64url"),
    };
  } catch {
    return null;
  } finally {
    bytes.fill(0);
  }
}

function canonicalBytes(value: string, min: number, max = min) {
  if (!/^[A-Za-z0-9_-]+$/u.test(value)) return null;
  const bytes = Buffer.from(value, "base64url");
  return bytes.length >= min && bytes.length <= max && bytes.toString("base64url") === value ? bytes : null;
}

export function openCredential(config: VaultConfig, binding: Binding, envelope: Envelope): string | null {
  const key = config.keys.get(envelope.keyVersion);
  const nonce = canonicalBytes(envelope.nonce, 12);
  const tag = canonicalBytes(envelope.tag, 16);
  const ciphertext = canonicalBytes(envelope.ciphertext, 16, 512);
  if (!key || !nonce || !tag || !ciphertext) return null;

  let prefix: Buffer | undefined;
  let suffix: Buffer | undefined;
  let plaintext: Buffer | undefined;
  try {
    const decipher = createDecipheriv("aes-256-gcm", key, nonce, { authTagLength: 16 });
    decipher.setAAD(additionalData(binding, envelope.keyVersion));
    decipher.setAuthTag(tag);
    prefix = decipher.update(ciphertext);
    suffix = decipher.final(); // Authenticate before returning any plaintext.
    plaintext = Buffer.concat([prefix, suffix]);
    const decoded = credentialKey.safeParse(new TextDecoder("utf-8", { fatal: true }).decode(plaintext));
    return decoded.success ? decoded.data : null;
  } catch {
    return null;
  } finally {
    prefix?.fill(0);
    suffix?.fill(0);
    plaintext?.fill(0);
  }
}
