import "server-only";

import type { NextRequest, NextResponse } from "next/server";
import { z } from "zod";

import type { PreviewAuth } from "./config";
import { createPreviewSession } from "./session";

const accountBrand = Symbol("verified-permanent-owner");
const accountId = z.uuid();

export type VerifiedVaultOwner = Readonly<{
  [accountBrand]: true;
  ownerId: string;
  authSessionId: string;
  supabaseUrl: string;
  apply: (response: NextResponse) => NextResponse;
}>;

export function isVerifiedVaultOwner(value: unknown): value is VerifiedVaultOwner {
  return typeof value === "object" && value !== null && accountBrand in value && value[accountBrand] === true;
}

export function sameOwnerOrigin(request: NextRequest, auth: PreviewAuth) {
  const origin = request.headers.get("origin");
  return request.nextUrl.origin === auth.origin && !request.nextUrl.search &&
    request.headers.get("host") === new URL(auth.origin).host &&
    request.headers.get("sec-fetch-site") === "same-origin" &&
    (request.method === "GET" ? origin === null || origin === auth.origin : origin === auth.origin);
}

export async function verifyPermanentOwner(
  request: NextRequest,
  auth: PreviewAuth,
  expectedOwnerId?: string,
): Promise<VerifiedVaultOwner | null> {
  if (!sameOwnerOrigin(request, auth) ||
      !request.cookies.getAll().some(({ name }) => /^aftercut-preview-auth(?:\.[0-9]+)?$/u.test(name))) return null;

  const session = createPreviewSession(request, auth);
  try {
    const current = await session.client.auth.getSession();
    const token = current.data.session?.access_token;
    if (current.error || !token) return null;
    // Local cookie payload is never the authority for user or MFA status.
    const { error, data: { user } } = await session.client.auth.getUser(token);
    if (error || !user || user.is_anonymous !== false || !user.confirmed_at ||
        !accountId.safeParse(user.id).success || (expectedOwnerId !== undefined && user.id !== expectedOwnerId)) return null;
    const signed = await session.client.auth.getClaims(token);
    const claims = signed.data?.claims;
    if (signed.error || claims?.sub !== user.id || claims.is_anonymous !== false ||
        claims.aud !== "authenticated" ||
        (claims.aal !== "aal2" && (claims.aal !== "aal1" || user.factors?.some(factor => factor.status === "verified")))) return null;
    const authSessionId = accountId.safeParse(claims.session_id);
    if (!authSessionId.success) return null;
    return {
      [accountBrand]: true,
      authSessionId: authSessionId.data,
      ownerId: user.id,
      supabaseUrl: auth.supabaseUrl,
      apply(response) {
        const withCookies = session.apply(response);
        withCookies.headers.set("Cache-Control", "private, no-store, max-age=0");
        return withCookies;
      },
    };
  } catch {
    return null;
  }
}
