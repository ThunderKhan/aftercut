import "server-only";

import { createCipheriv, randomBytes, type KeyObject } from "node:crypto";
import type { NextRequest } from "next/server";
import { z } from "zod";

import { getStudioGoogleAuth } from "@/server/auth/config";
import { studioVaultIdentityEvidence } from "@/server/auth/restricted-google";
import { createRestrictedSession, hasRestrictedSessionCookie } from "@/server/auth/session";
import { credentialExpectedVersion, credentialKey } from "@/services/credentials/contract";

// Preparation primitives. No route, driver, decryption or dispatch calls.
const provider = z.enum(["google", "groq", "openrouter"]);
const keyVersion = z.string().regex(/^[A-Za-z][A-Za-z0-9_-]{1,19}$/u);
const claims = z.object({
  sub: z.uuid(), session_id: z.uuid(), iss: z.string(), exp: z.int(),
  aud: z.literal("authenticated"), role: z.literal("authenticated"),
  is_anonymous: z.literal(false), aal: z.enum(["aal1", "aal2"]),
});
const linkedPrimaryMethods = new Set(["oauth", "password", "email/signup"]);
const linkedSessionMethods = z.array(z.object({
  method: z.enum(["oauth", "password", "email/signup", "totp", "token_refresh"]),
  timestamp: z.int().positive(),
})).min(1).max(12).refine(methods => methods.filter(entry => linkedPrimaryMethods.has(entry.method)).length === 1);

function hasLinkedSessionMethod(value: unknown, aal: "aal1" | "aal2", now: number) {
  const proof = linkedSessionMethods.safeParse(value);
  return proof.success && proof.data.every(entry => entry.timestamp * 1_000 <= now + 5_000 &&
    (entry.method !== "totp" || aal === "aal2"));
}

const row = z.strictObject({
  account_id: z.uuid(), provider, version: credentialExpectedVersion,
  removed: z.boolean(), key_version: keyVersion.nullable(),
}).refine(value => value.removed === (value.key_version === null));

type Actor = Readonly<{ accountId: string; sessionId: string; projectUrl: string }>;
const access = new WeakMap<Actor, string>();
export function hostedBearer(actor: Actor) {
  return isCurrentStudioVaultActor(actor) ? access.get(actor) : undefined;
}
const expires = new WeakMap<Actor, number>();

export function isCurrentStudioVaultActor(actor: Actor) {
  return (expires.get(actor) ?? 0) > Date.now();
}

export async function verifyStudioVaultActor(request: NextRequest): Promise<Actor | null> {
  const config = getStudioGoogleAuth();
  const requestOrigin = request.headers.get("origin");
  if (!config || request.nextUrl.origin !== config.origin || request.nextUrl.search ||
      request.headers.get("host") !== new URL(config.origin).host ||
      request.headers.get("sec-fetch-site") !== "same-origin" ||
      !["GET", "POST", "PATCH", "DELETE"].includes(request.method) ||
      (requestOrigin !== config.origin && !(request.method === "GET" && requestOrigin === null)) ||
      !hasRestrictedSessionCookie(request)) return null;

  try {
    const { client } = createRestrictedSession(request, config);
    const cached = await client.auth.getSession();
    const token = cached.data.session?.access_token;
    if (cached.error || !token) return null;
    const verified = await client.auth.getUser(token);
    const user = verified.data.user;
    if (verified.error || !user) return null;
    const evidence = studioVaultIdentityEvidence(user, config);
    if (!evidence) return null;
    const signed = await client.auth.getClaims(token);
    const parsed = claims.safeParse(signed.data?.claims);
    const now = Date.now();
    if (signed.error || !parsed.success || parsed.data.sub !== user.id ||
        parsed.data.iss !== config.supabaseUrl + "/auth/v1" || parsed.data.exp * 1_000 <= now ||
        (parsed.data.aal === "aal1" && user.factors?.some(factor => factor.status === "verified")) ||
        (evidence === "verified-google-password-pair" && !hasLinkedSessionMethod(signed.data?.claims?.amr, parsed.data.aal, now))) return null;

    const actor: Actor = Object.freeze({ accountId: user.id, sessionId: parsed.data.session_id, projectUrl: config.supabaseUrl });
    if (process.env.NODE_ENV === "production") access.set(actor, token);
    expires.set(actor, Math.min(parsed.data.exp * 1_000, now + 15_000));
    return actor;
  } catch {
    return null;
  }
}

export function studioVaultReadiness(actor: Actor, rows: unknown) {
  if (!isCurrentStudioVaultActor(actor)) return null;
  const parsed = z.array(row).max(3).safeParse(rows);
  if (!parsed.success || parsed.data.some(entry => entry.account_id !== actor.accountId) ||
      new Set(parsed.data.map(entry => entry.provider)).size !== parsed.data.length) return null;
  return parsed.data.map(entry => ({ provider: entry.provider, version: entry.version,
    status: entry.removed ? "not-stored" as const : "stored-not-verified" as const }));
}

export function sealStudioVaultCredential(actor: Actor, providerId: unknown, nextVersion: number,
  key: unknown, encryption: { version: string; material: KeyObject }) {
  const source = credentialKey.safeParse(key);
  const selected = provider.safeParse(providerId);
  if (!isCurrentStudioVaultActor(actor) || !source.success || !selected.success ||
      !credentialExpectedVersion.safeParse(nextVersion).success || !keyVersion.safeParse(encryption.version).success ||
      encryption.material.type !== "secret" || encryption.material.symmetricKeySize !== 32) return null;
  const plaintext = Buffer.from(source.data, "utf8");
  try {
    const nonce = randomBytes(12);
    const cipher = createCipheriv("aes-256-gcm", encryption.material, nonce, { authTagLength: 16 });
    cipher.setAAD(Buffer.from(JSON.stringify([
      "aftercut-studio-account-credential-v1", actor.projectUrl, actor.accountId, selected.data,
      nextVersion, encryption.version,
    ]), "utf8"));
    const ciphertext = Buffer.concat([cipher.update(plaintext), cipher.final()]);
    return { key_version: encryption.version, nonce: nonce.toString("base64url"),
      ciphertext: ciphertext.toString("base64url"), tag: cipher.getAuthTag().toString("base64url") };
  } catch {
    return null;
  } finally {
    plaintext.fill(0);
  }
}
