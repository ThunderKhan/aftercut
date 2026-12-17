import "server-only";

import { createHash, randomBytes } from "node:crypto";
import { constants } from "node:fs";
import { lstat, open } from "node:fs/promises";
import { homedir } from "node:os";
import { join, relative } from "node:path";
import type { NextRequest, NextResponse } from "next/server";
import { z } from "zod";

import { getPreviewAuth, type PreviewAuth } from "./config";
import { createPreviewSession } from "./session";
import { sameOwnerOrigin } from "./verified-owner";

const id = z.uuid();
const periodMs = 15_000;
const localDir = join(homedir(), ".aftercut-mfa");
const cookie = /^aftercut-preview-auth(?:\.(?:0|[1-9][0-9]*))?$/u;
export const setupName = "Aftercut preview";
export const mfaEnrollmentMs = 5 * 60 * 1_000;

export function getLocalMfaConfig() {
  const auth = getPreviewAuth();
  const owner = id.safeParse(process.env.AFTERCUT_AUTH_MFA_OWNER_ID);
  if (!auth?.google || auth.emailRecipient || !owner.success ||
      process.env.AFTERCUT_AUTH_MFA_PREVIEW !== "owner-totp-v1" ||
      process.env.AFTERCUT_BYOK_BOUND_PID !== String(process.pid) || !process.getuid || !constants.O_NOFOLLOW) return null;
  return { auth, ownerId: owner.data };
}

export async function mfaDirectoryReady() {
  try {
    if (!relative(process.cwd(), localDir).startsWith("../")) return false;
    const stat = await lstat(localDir);
    return stat.isDirectory() && stat.uid === process.getuid?.() && (stat.mode & 0o077) === 0;
  } catch {
    return false;
  }
}

export async function reserveMfaAttempt(project: string, ownerId: string) {
  if (!await mfaDirectoryReady()) return false;
  const subject = createHash("sha256").update(project + "|" + ownerId).digest("hex");
  const slot = Math.floor(Date.now() / periodMs);
  try {
    // Empty markers contain no factor ID, seed, code, browser cookie or token.
    const file = await open(join(localDir, "mfa-attempt-" + slot + "-" + subject), "wx", 0o600);
    try {
      await file.sync();
    } finally {
      await file.close();
    }
    const dir = await open(localDir, constants.O_RDONLY | constants.O_DIRECTORY | constants.O_NOFOLLOW);
    try {
      await dir.sync();
    } finally {
      await dir.close();
    }
    return true;
  } catch {
    return false;
  }
}

const method = z.object({ method: z.string(), timestamp: z.int().positive() });
const scopedClaims = z.object({
  aud: z.literal("authenticated"),
  sub: id,
  iss: z.string(),
  role: z.literal("authenticated"),
  is_anonymous: z.literal(false),
  aal: z.enum(["aal1", "aal2"]),
  session_id: id,
  exp: z.int().positive(),
  amr: z.array(method).optional(),
});
type ScopedClaims = z.infer<typeof scopedClaims>;
type PreviewSession = ReturnType<typeof createPreviewSession>;

function sameClaims(claims: unknown, auth: PreviewAuth, ownerId: string) {
  const parsed = scopedClaims.safeParse(claims);
  if (!parsed.success) return null;
  const data = parsed.data;
  return data.iss === auth.supabaseUrl + "/auth/v1" && data.sub === ownerId && data.exp * 1_000 > Date.now()
    ? data : null;
}

export function hasMfaSessionCookie(request: NextRequest) {
  return request.cookies.getAll().some(({ name }) => cookie.test(name));
}

export async function inspectMfaCaller(request: NextRequest, auth: PreviewAuth, ownerId: string) {
  // This deliberately cannot pass an AAL1 user to any data/billing API.
  if (!sameOwnerOrigin(request, auth) || !hasMfaSessionCookie(request)) return null;
  try {
    const session = createPreviewSession(request, auth);
    const cached = await session.client.auth.getSession();
    const bearer = cached.data.session?.access_token;
    if (cached.error || !bearer) return null;
    const { data: { user }, error } = await session.client.auth.getUser(bearer);
    if (error || !user || !user.confirmed_at || user.is_anonymous !== false ||
        user.id !== ownerId || !user.identities?.some(item => item.provider === "google")) return null;
    const signed = await session.client.auth.getClaims(bearer);
    const claims = !signed.error && sameClaims(signed.data?.claims, auth, ownerId);
    if (!claims) return null;
    const now = Date.now();
    const recentOAuth = claims.amr?.some(item => {
      const age = now - item.timestamp * 1_000;
      return item.method === "oauth" && age >= -5_000 && age <= 15 * 60 * 1_000;
    }) ?? false;
    return { session, claims, recentOAuth, factors: user.factors ?? [] };
  } catch {
    return null;
  }
}

export async function confirmedStepUp(
  session: PreviewSession, auth: PreviewAuth, original: ScopedClaims, newBearer: string,
) {
  const signed = await session.client.auth.getClaims(newBearer);
  const final = !signed.error && sameClaims(signed.data?.claims, auth, original.sub);
  return Boolean(final && final.aal === "aal2" && final.session_id === original.session_id);
}

export function applyMfaCookies(session: PreviewSession, response: NextResponse) {
  const applied = session.apply(response);
  applied.headers.set("Cache-Control", "private, no-store, max-age=0");
  return applied;
}

type Phase = Readonly<
  { kind: "enroll" } |
  { kind: "verify"; factorId: string; pending: boolean }
>;
type Intent = Readonly<{ token: string; sessionId: string; project: string; ownerId: string; expiresAt: number; phase: Phase }>;
let latest: Intent | undefined;
let active = false;
let checking = false;
let nextCheckAt = 0;

export function beginMfaStatusCheck() {
  const now = Date.now();
  if (checking || active || now < nextCheckAt) return null;
  checking = true;
  nextCheckAt = now + 3_000;
  return () => { checking = false; };
}

export function issueMfaIntent(original: ScopedClaims, project: string, phase: Phase, windowMs: number) {
  latest = {
    token: randomBytes(32).toString("base64url"), sessionId: original.session_id, ownerId: original.sub,
    project, phase, expiresAt: Math.min(Date.now() + windowMs, original.exp * 1_000),
  };
  return { intent: latest.token, expiresAt: latest.expiresAt };
}

// An unguessable issued intent constrains throttled mutations before reading
// Auth again; it does not authenticate the caller or permit a factor change.
export function readMfaIntent(token: string, ownerId: string, project: string) {
  const value = latest;
  return value?.token === token && value.expiresAt > Date.now() &&
    value.ownerId === ownerId && value.project === project ? value : null;
}

export function mfaIntentMatchesSession(intent: Intent, claims: ScopedClaims) {
  return intent.expiresAt > Date.now() && intent.sessionId === claims.session_id &&
    intent.ownerId === claims.sub;
}

export function beginMfaIntent(value: Intent) {
  if (active || checking || latest !== value || value.expiresAt <= Date.now()) return null;
  active = true;
  latest = undefined;
  return () => { active = false; };
}

export function mfaMutationActive() {
  return active;
}
