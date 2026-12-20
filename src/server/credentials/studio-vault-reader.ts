import "server-only";

import { createDecipheriv, type KeyObject } from "node:crypto";
import { z } from "zod";

import { credentialKey } from "@/services/credentials/contract";
import type { OrdinaryProvider } from "@/services/credentials/ordinary-provider";

import type { OrdinaryVaultActor } from "./studio-byok-review";
import { isCurrentStudioVaultActor } from "./studio-vault-review";

const envelope = z.strictObject({
  key_version: z.string().regex(/^[A-Za-z][A-Za-z0-9_-]{1,19}$/u),
  nonce: z.string().regex(/^[A-Za-z0-9_-]{16}$/u),
  ciphertext: z.string().regex(/^[A-Za-z0-9_-]{22,683}$/u),
  tag: z.string().regex(/^[A-Za-z0-9_-]{22}$/u),
});

/** Private executor only. Opens the existing AES-GCM envelope, with no legacy/owner key fallback. */
export function openOrdinarySavedKey(actor: OrdinaryVaultActor, provider: OrdinaryProvider, revision: number,
  raw: unknown, keyring: { version: string; material: KeyObject }) {
  const parsed = envelope.safeParse(raw);
  if (!isCurrentStudioVaultActor(actor) || !parsed.success || parsed.data.key_version !== keyring.version) return null;
  const { key_version, nonce, ciphertext, tag } = parsed.data;
  const ciphertextBytes = Buffer.from(ciphertext, "base64url");
  if (ciphertextBytes.length < 16 || ciphertextBytes.length > 512 || ciphertextBytes.toString("base64url") !== ciphertext) return null;
  const authTag = Buffer.from(tag, "base64url");
  if (authTag.length !== 16 || authTag.toString("base64url") !== tag) return null;

  let head: Buffer | undefined;
  let last: Buffer | undefined;
  let text: Buffer | undefined;
  try {
    const decipher = createDecipheriv("aes-256-gcm", keyring.material, Buffer.from(nonce, "base64url"), { authTagLength: 16 });
    decipher.setAAD(Buffer.from(JSON.stringify([
      "aftercut-studio-account-credential-v1", actor.projectUrl, actor.accountId, provider, revision, key_version,
    ]), "utf8"));
    decipher.setAuthTag(authTag);
    head = decipher.update(ciphertextBytes);
    last = decipher.final();
    text = Buffer.concat([head, last]);
    const decoded = credentialKey.max(256).safeParse(new TextDecoder("utf-8", { fatal: true }).decode(text));
    return decoded.success ? decoded.data : null;
  } catch {
    return null;
  } finally {
    head?.fill(0);
    last?.fill(0);
    text?.fill(0);
  }
}
