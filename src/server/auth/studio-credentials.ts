import "server-only";

import { randomBytes } from "node:crypto";
import type { User } from "@supabase/supabase-js";
import type { NextRequest, NextResponse } from "next/server";
import { z } from "zod";

import { getPublicGooglePasswordAuth, normalizeEmail, type PublicGooglePasswordAuth } from "./config";
import { isVerifiedStudioUser, promoteStudioPasswordSession } from "./restricted-google";
import { createRestrictedSession, hasRestrictedSessionCookie, isolatedRestrictedSession } from "./session";

export const securityPath = "/studio/security";
export const confirmPath = "/auth/studio-credentials/confirm";
const cookie = "aftercut-native-security";
const browserCookie = { path: "/auth/studio-credentials", sameSite: "lax", httpOnly: true, secure: false } as const;

export function getStudioCredentialsConfig() {
  // Project configuration is an operator attestation, not discoverable through a publishable key.
  return process.env.AFTERCUT_STUDIO_CREDENTIALS_PREVIEW === "verified-native-v1"
    ? getPublicGooglePasswordAuth() : null;
}

const byteBound = z.string().max(72).refine(password => new TextEncoder().encode(password).length <= 72);
const currentPassword = byteBound.refine(password => password.length > 0);
const newPassword = byteBound.refine(password => [...password].length >= 12);
const emailField = z.string().max(254);
export const credentialForm = z.discriminatedUnion("action", [
  z.strictObject({ action: z.literal("change-email"), email: emailField, currentPassword }),
  z.strictObject({ action: z.literal("change-password"), currentPassword, password: newPassword, confirm: newPassword }),
]);

export function nativeCredentialsUser(user: User | null, config: PublicGooglePasswordAuth, nativeOnly = false) {
  if (!user || !isVerifiedStudioUser(user, config)) return false;
  const identities = user.identities ?? [];
  return (!nativeOnly || identities.length === 1) && identities.some(identity =>
    identity.provider === "email" && identity.id === user.id && identity.user_id === user.id &&
    identity.identity_data?.sub === user.id && identity.identity_data?.email_verified === true);
}

export async function currentCredentialsUser(request: NextRequest, config: PublicGooglePasswordAuth) {
  if (!hasRestrictedSessionCookie(request)) return null;
  const session = createRestrictedSession(request, config);
  const verified = await session.client.auth.getUser();
  return verified.error || !nativeCredentialsUser(verified.data.user, config) ? null : verified.data.user;
}

type Adapter = ReturnType<typeof isolatedRestrictedSession>;

export async function reauthenticateCredentials(user: User, password: string, config: PublicGooglePasswordAuth) {
  const email = normalizeEmail(user.email);
  if (!email) return null;
  const exchange = isolatedRestrictedSession(config);
  const result = await exchange.client.auth.signInWithPassword({ email, password });
  const next = result.data.user;
  const promoted = isolatedRestrictedSession(config);
  if (result.error || next?.id !== user.id || !nativeCredentialsUser(next, config) ||
      !await promoteStudioPasswordSession({ config, exchanged: result.data, session: promoted }, email)) {
    if (result.data.session) await revokeCredentialSession(exchange);
    return null;
  }
  return promoted;
}

const claims = z.object({
  iss: z.string(), sub: z.uuid(), session_id: z.uuid(),
  aud: z.literal("authenticated"), role: z.literal("authenticated"),
  is_anonymous: z.literal(false), aal: z.enum(["aal1", "aal2"]),
  iat: z.int(), exp: z.int(), amr: z.array(z.object({ method: z.string(), timestamp: z.int() })),
});

export async function verifyCredentialProof(session: Adapter, user: User | null, config: PublicGooglePasswordAuth,
  expected: { subject: string; email: string; started: number }) {
  if (!user || !nativeCredentialsUser(user, config, true) ||
      normalizeEmail(user.email) !== expected.email || user.id !== expected.subject) return false;
  const current = await session.client.auth.getSession();
  const token = current.data.session?.access_token;
  if (current.error || !token || current.data.session?.user?.id !== user.id) return false;
  const authoritative = await session.client.auth.getUser(token);
  if (authoritative.error || authoritative.data.user?.id !== user.id ||
      normalizeEmail(authoritative.data.user.email) !== expected.email ||
      !nativeCredentialsUser(authoritative.data.user, config, true)) return false;
  const verified = await session.client.auth.getClaims(token);
  const parsed = claims.safeParse(verified.data?.claims);
  const now = Date.now();
  if (verified.error || !parsed.success) return false;
  const data = parsed.data;
  return data.iss === config.supabaseUrl + "/auth/v1" && data.sub === user.id &&
    data.exp * 1_000 > now && data.iat * 1_000 <= now + 5_000 && data.iat * 1_000 >= expected.started - 5_000 &&
    data.amr.some(item => item.method === "email_change" && item.timestamp * 1_000 >= expected.started - 5_000 &&
      item.timestamp * 1_000 <= now + 5_000 && item.timestamp * 1_000 <= data.iat * 1_000 + 5_000);
}

type Intent = {
  project: string;
  email: string;
  subject: string;
  started: number;
  end: number;
  session: Adapter;
};

// Loopback-only, single-process state. Browser holds only an opaque, short-lived handle.
const shared = globalThis as typeof globalThis & { aftercutNativeSecurity?: Map<string, Intent> };
const pending = shared.aftercutNativeSecurity ??= new Map<string, Intent>();

export function securityIntent(request: NextRequest, config: PublicGooglePasswordAuth) {
  const handle = request.cookies.get(cookie)?.value;
  if (!handle || !/^[A-Za-z0-9_-]{43}$/u.test(handle)) return null;
  const intent = pending.get(handle);
  if (!intent || intent.end <= Date.now() || intent.project !== config.supabaseUrl) return null;
  return { handle, intent };
}

export function replaceSecurityIntent(request: NextRequest, config: PublicGooglePasswordAuth,
  input: Omit<Intent, "started" | "end" | "project">) {
  const old = securityIntent(request, config);
  if (old) pending.delete(old.handle);
  const now = Date.now();
  if (pending.size >= 32) return null;
  const handle = randomBytes(32).toString("base64url");
  const duration = 20 * 60_000;
  pending.set(handle, { ...input, project: config.supabaseUrl, started: now, end: now + duration });
  setTimeout(() => pending.delete(handle), duration).unref();
  return { handle, remaining: duration / 1000 };
}

export function takeSecurityIntent(request: NextRequest, config: PublicGooglePasswordAuth) {
  const value = securityIntent(request, config);
  if (value) pending.delete(value.handle);
  return value?.intent ?? null;
}

export function setSecurityCookie(response: NextResponse, value: { handle: string; remaining: number }) {
  response.cookies.set(cookie, value.handle, { ...browserCookie, maxAge: value.remaining });
  return response;
}

export function clearSecurityCookie(response: NextResponse) {
  return setSecurityCookie(response, { handle: "", remaining: 0 });
}

export async function revokeCredentialSession(session: Adapter) {
  // Ephemeral proof, not the user's owner or Studio session.
  try { await session.client.auth.signOut({ scope: "local" }); } catch { /* never retry a mutation */ }
}
