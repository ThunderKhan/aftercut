import "server-only";

import type { Session, User } from "@supabase/supabase-js";
import { z } from "zod";

import { normalizeEmail, type StudioGoogleAuth } from "./config";
import { singleGoogleIdentity } from "./google-oauth";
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

// Match the public pre-create SQL's provider-email comparison, not the
// narrower manual email form. Its C collation folds ASCII only and doesn't trim.
function normalizePublicGoogleEmail(value: string) {
  if (value.length > 508 || !/^[^@]+@[A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)+$/u.test(value)) return undefined;
  const characters = [...value];
  if (characters.length > 254 || characters.some(character => character <= "\x20" || character === "\x7f")) return undefined;
  return value.replace(/[A-Z]/gu, upper => upper.toLowerCase());
}

// Only call with Supabase's authoritative User. The Google provider identity
// and confirmed account email must agree. User-editable metadata grants no
// access, and a different or linked identity never qualifies.
export function isVerifiedStudioGoogleUser(user: User, config: StudioGoogleAuth): boolean {
  const identity = singleGoogleIdentity(user);
  const details = identity?.identity_data;
  const normalize = "restricted" in config ? normalizeEmail : normalizePublicGoogleEmail;
  const email = typeof user.email === "string" ? normalize(user.email) : undefined;

  if (!identity || !email || user.is_anonymous !== false ||
      typeof user.confirmed_at !== "string" || !user.confirmed_at ||
      typeof user.email_confirmed_at !== "string" || !user.email_confirmed_at ||
      !uuid.safeParse(user.id).success || details?.email_verified !== true ||
      typeof details.email !== "string" || normalize(details.email) !== email) return false;

  if ("restricted" in config) {
    return identity.id === config.restricted.subject && email === config.restricted.email;
  }

  // Google defines a case-sensitive subject up to 255 ASCII characters.
  // Match the pre-create gate's printable, non-space ASCII policy.
  return config.publicGoogle === true && /^[!-~]{1,255}$/u.test(identity.id);
}

// OAuth freshness is a callback requirement, not a bound on a valid session's
// lifetime. AAL1 is enough to sign in here, not to access privileged routes.
function matchesStudioGoogleClaims(input: unknown, config: StudioGoogleAuth, userId: string, now: number) {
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
  config: StudioGoogleAuth;
  exchanged: { user: User | null; session: Session | null };
  session: ReturnType<typeof createPreviewSession>;
  now?: number;
};

// 'session' is a fresh, empty adapter. Never apply the exchange adapter's
// session cookies: its response may contain Google provider credentials.
export async function promoteStudioGoogleSession({ config, exchanged, session, now }: Promotion): Promise<boolean> {
  const candidate = exchanged.session;
  const userId = exchanged.user?.id;
  if (!candidate || !userId || candidate.user?.id !== userId ||
      !candidate.access_token || !candidate.refresh_token) return false;

  const { access_token, refresh_token } = candidate;
  const verified = await session.client.auth.getUser(access_token);
  const user = verified.data.user;
  if (verified.error || !user || user.id !== userId || !isVerifiedStudioGoogleUser(user, config)) return false;

  const signed = await session.client.auth.getClaims(access_token);
  if (signed.error || !matchesStudioGoogleClaims(signed.data?.claims, config, userId, now ?? Date.now())) return false;

  // For a valid, unexpired token the SDK gets the authoritative User again
  // and constructs a Supabase-only session with exactly the supplied tokens.
  const promoted = await session.client.auth.setSession({ access_token, refresh_token });
  const promotedSession = promoted.data.session;
  const promotedUser = promoted.data.user;
  return Boolean(
    !promoted.error && promotedUser?.id === userId && isVerifiedStudioGoogleUser(promotedUser, config) &&
    promotedSession?.user?.id === userId && isVerifiedStudioGoogleUser(promotedSession.user, config) &&
    promotedSession.access_token === access_token && promotedSession.refresh_token === refresh_token &&
    promotedSession.provider_token == null && promotedSession.provider_refresh_token == null,
  );
}
