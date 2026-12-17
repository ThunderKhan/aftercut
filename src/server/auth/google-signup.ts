import "server-only";

import { randomBytes } from "node:crypto";
import { constants } from "node:fs";
import type { User } from "@supabase/supabase-js";
import type { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getPreviewAuth, type PreviewAuth } from "./config";

export const signupCallback = "/auth/signup/callback";
const cookie = "aftercut-google-signup";
const scope = { path: "/auth", httpOnly: true, sameSite: "lax", secure: false } as const;
const lifetime = 600;
const uuid = z.uuid();

export type SignupConfig = {
  auth: PreviewAuth;
  subject: string;
  ownerId?: string;
};

// In Supabase, registration and automatic linking can happen BEFORE our
// callback. This separate opt-in attests to an isolated Google-only project,
// no conflicting identities and an upstream allowlist for this Google subject.
// Login configuration alone can never turn it on.
export function getSignupConfig(): SignupConfig | null {
  const auth = getPreviewAuth();
  const subject = process.env.AFTERCUT_GOOGLE_SIGNUP_SUBJECT;
  const ownerId = process.env.AFTERCUT_AUTH_MFA_OWNER_ID;
  if (!auth?.google || auth.emailRecipient || !process.getuid || !constants.O_NOFOLLOW ||
      process.env.AFTERCUT_BYOK_BOUND_PID !== String(process.pid) ||
      process.env.AFTERCUT_GOOGLE_SIGNUP_PREVIEW !== "approved-google-only-v1" ||
      process.env.AFTERCUT_GOOGLE_SIGNUP_PROJECT !== auth.supabaseUrl ||
      process.env.AFTERCUT_PROFILE_PREVIEW !== "owner-rls-v1" ||
      process.env.AFTERCUT_AUTH_MFA_PREVIEW !== "owner-totp-v1" ||
      !subject || !/^[0-9]{6,64}$/u.test(subject) ||
      (ownerId !== undefined && !uuid.safeParse(ownerId).success)) return null;
  return { auth, subject, ...(ownerId ? { ownerId } : {}) };
}

export function approvedGoogleUser(user: User, config: SignupConfig) {
  const identities = user.identities;
  const identity = identities?.[0];
  const providers = user.app_metadata?.providers;
  return Boolean(user.is_anonymous === false && user.confirmed_at && user.email_confirmed_at &&
    uuid.safeParse(user.id).success && (!config.ownerId || user.id === config.ownerId) &&
    user.app_metadata?.provider === "google" && Array.isArray(providers) &&
    providers.length === 1 && providers[0] === "google" &&
    identities?.length === 1 && identity?.provider === "google" && identity.user_id === user.id &&
    identity.id === config.subject && identity.identity_data?.sub === config.subject);
}

const claims = z.object({
  aud: z.literal("authenticated"), role: z.literal("authenticated"), is_anonymous: z.literal(false),
  aal: z.enum(["aal1", "aal2"]), iss: z.string(), sub: uuid, session_id: uuid, exp: z.int(),
  amr: z.array(z.object({ method: z.string(), timestamp: z.int() })),
});

export function matchesSignupClaims(input: unknown, auth: PreviewAuth, ownerId: string, started: number) {
  const parsed = claims.safeParse(input);
  if (!parsed.success) return false;
  const data = parsed.data;
  const now = Date.now();
  return data.iss === auth.supabaseUrl + "/auth/v1" && data.sub === ownerId && data.exp * 1000 > now &&
    data.amr.some(item => item.method === "oauth" && item.timestamp * 1000 >= started - 5000 &&
      item.timestamp * 1000 <= now + 5000);
}

export function validGoogleDestination(url: URL, auth: PreviewAuth) {
  const query = url.searchParams;
  return url.origin === auth.supabaseUrl && url.pathname === "/auth/v1/authorize" &&
    !url.username && !url.password && !url.hash &&
    query.size === 4 && query.get("provider") === "google" &&
    query.get("redirect_to") === auth.origin + signupCallback &&
    query.get("code_challenge_method") === "s256" &&
    /^[A-Za-z0-9_-]{43}$/u.test(query.get("code_challenge") ?? "");
}

type Intent = {
  project: string;
  subject: string;
  flowId: string;
  verifier: string;
  started: number;
};

// The dedicated loopback runner is a single process. Route bundles share
// this bounded store. A restart loses pending attempts and fails closed.
const runtime = globalThis as typeof globalThis & { aftercutSignupIntents?: Map<string, Intent> };
const pending = runtime.aftercutSignupIntents ??= new Map<string, Intent>();

export function startSignup(response: NextResponse, config: SignupConfig, flowId: string, verifier: string) {
  if (pending.size >= 8) return null;
  const handle = randomBytes(32).toString("base64url");
  pending.set(handle, {
    project: config.auth.supabaseUrl, subject: config.subject, flowId, verifier, started: Date.now(),
  });
  setTimeout(() => pending.delete(handle), lifetime * 1000).unref();
  response.cookies.set(cookie, handle, { ...scope, maxAge: lifetime });
  return response;
}

export function consumeSignup(request: NextRequest, config?: SignupConfig) {
  const handle = request.cookies.get(cookie)?.value;
  if (!handle) return null;
  const intent = pending.get(handle);
  pending.delete(handle);
  if (!intent || !config || intent.project !== config.auth.supabaseUrl || intent.subject !== config.subject ||
      Date.now() - intent.started >= lifetime * 1000) return null;
  return intent;
}

export function clearSignup(response: NextResponse) {
  response.cookies.set(cookie, "", { ...scope, maxAge: 0 });
  return response;
}
