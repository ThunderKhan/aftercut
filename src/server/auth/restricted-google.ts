import "server-only";

import type { Session, User } from "@supabase/supabase-js";
import { z } from "zod";

import { normalizeEmail, type RestrictedGoogleAuth } from "./config";
import type { createPreviewSession } from "./session";

const uuid = z.uuid();
const clockSkew = 5_000;
const oauthLifetime = 20 * 60 * 1_000;

const claimsSchema = z.object({
  iss: z.string(),
  aud: z.literal("authenticated"),
  role: z.literal("authenticated"),
  sub: uuid,
  session_id: uuid,
  is_anonymous: z.literal(false),
  aal: z.enum(["aal1", "aal2"]),
  iat: z.int(),
  exp: z.int(),
  amr: z.array(z.object({ method: z.string(), timestamp: z.int() })),
});

// Only call with Supabase's authoritative User. The Google provider identity
// and confirmed account email must agree. User-editable metadata grants no
// access, and a different or linked identity never qualifies.
export function isApprovedRestrictedGoogleUser(user: User, config: RestrictedGoogleAuth): boolean {
  const { subject, email } = config.restricted;
  const identities = user.identities;
  const identity = Array.isArray(identities) ? identities[0] : undefined;
  const details = identity?.identity_data;
  const providers = user.app_metadata?.providers;

  return Boolean(
    user.is_anonymous === false && typeof user.confirmed_at === "string" && user.confirmed_at.length > 0 &&
    typeof user.email_confirmed_at === "string" && user.email_confirmed_at.length > 0 &&
    uuid.safeParse(user.id).success && typeof user.email === "string" && normalizeEmail(user.email) === email &&
    user.app_metadata?.provider === "google" && Array.isArray(providers) &&
    providers.length === 1 && providers[0] === "google" &&
    identities?.length === 1 && identity?.provider === "google" && identity.user_id === user.id &&
    identity.id === subject && details?.sub === subject && details.email_verified === true &&
    typeof details.email === "string" && normalizeEmail(details.email) === email,
  );
}

// OAuth freshness is a callback requirement, not a bound on a valid session's
// lifetime. AAL1 is enough to sign in here, not to access privileged routes.
function matchesRestrictedGoogleClaims(input: unknown, config: RestrictedGoogleAuth, userId: string, now: number) {
  const parsed = claimsSchema.safeParse(input);
  if (!parsed.success) return false;
  const { iss, sub, iat, exp, amr } = parsed.data;
  return iss === config.supabaseUrl + "/auth/v1" && sub === userId &&
    iat * 1_000 >= now - oauthLifetime && iat * 1_000 <= now + clockSkew &&
    exp * 1_000 > now &&
    amr.some(({ method, timestamp }) => method === "oauth" &&
      timestamp * 1_000 >= now - oauthLifetime && timestamp * 1_000 <= now + clockSkew &&
      timestamp * 1_000 <= iat * 1_000 + clockSkew);
}

type Promotion = {
  config: RestrictedGoogleAuth;
  exchanged: { user: User | null; session: Session | null };
  session: ReturnType<typeof createPreviewSession>;
  now?: number;
};

// 'session' is a fresh, empty adapter. Never apply the exchange adapter's
// session cookies: its response may contain Google provider credentials.
export async function promoteRestrictedGoogleSession({ config, exchanged, session, now }: Promotion): Promise<boolean> {
  const candidate = exchanged.session;
  const userId = exchanged.user?.id;
  if (!candidate || !userId || candidate.user?.id !== userId ||
      !candidate.access_token || !candidate.refresh_token) return false;

  const { access_token, refresh_token } = candidate;
  const verified = await session.client.auth.getUser(access_token);
  const user = verified.data.user;
  if (verified.error || !user || user.id !== userId || !isApprovedRestrictedGoogleUser(user, config)) return false;

  const signed = await session.client.auth.getClaims(access_token);
  if (signed.error || !matchesRestrictedGoogleClaims(signed.data?.claims, config, userId, now ?? Date.now())) return false;

  // For a valid, unexpired token the SDK gets the authoritative User again
  // and constructs a Supabase-only session with exactly the supplied tokens.
  const promoted = await session.client.auth.setSession({ access_token, refresh_token });
  const promotedSession = promoted.data.session;
  const promotedUser = promoted.data.user;
  return Boolean(
    !promoted.error && promotedUser?.id === userId && isApprovedRestrictedGoogleUser(promotedUser, config) &&
    promotedSession?.user?.id === userId && isApprovedRestrictedGoogleUser(promotedSession.user, config) &&
    promotedSession.access_token === access_token && promotedSession.refresh_token === refresh_token &&
    promotedSession.provider_token == null && promotedSession.provider_refresh_token == null,
  );
}
