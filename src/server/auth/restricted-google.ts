import "server-only";

import type { Session, User } from "@supabase/supabase-js";
import { z } from "zod";

import { normalizeEmail, type PublicGooglePasswordAuth, type StudioGoogleAuth } from "./config";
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

// Only used in the combined mode, with a Supabase-authoritative User. We
// never link records ourselves or select a local account by email.
function combinedIdentityMethods(user: User) {
  const email = typeof user.email === "string" ? normalizePublicGoogleEmail(user.email) : undefined;
  const identities = user.identities;
  const providers = user.app_metadata?.providers;
  if (!email || user.is_anonymous !== false || typeof user.confirmed_at !== "string" || !user.confirmed_at ||
      typeof user.email_confirmed_at !== "string" || !user.email_confirmed_at ||
      !uuid.safeParse(user.id).success || !Array.isArray(identities) || identities.length < 1 ||
      identities.length > 2 || !Array.isArray(providers) || new Set(providers).size !== identities.length ||
      providers.length !== identities.length || typeof user.app_metadata?.provider !== "string" ||
      !providers.includes(user.app_metadata.provider)) return null;

  const methods = new Set<"oauth" | "email">();
  let authoritativeGoogle = false;
  for (const identity of identities) {
    const details = identity.identity_data;
    if (identity.user_id !== user.id || !providers.includes(identity.provider) ||
        typeof details?.email !== "string" || normalizePublicGoogleEmail(details.email) !== email) return null;
    if (identity.provider === "email" && !methods.has("email") &&
        identity.id === user.id && details.sub === user.id && details.email_verified === true) {
      methods.add("email");
    } else if (identity.provider === "google" && !methods.has("oauth") &&
        typeof identity.id === "string" && /^[!-~]{1,255}$/u.test(identity.id) &&
        details.sub === identity.id && details.email_verified === true) {
      const domain = email.split("@")[1];
      const customClaims = details.custom_claims;
      // Non-Gmail addresses without a Google Workspace domain are not
      // currently vouched for by Google. Never use those to cross identities.
      authoritativeGoogle = domain === "gmail.com" ||
        (typeof domain === "string" && customClaims?.hd === domain);
      methods.add("oauth");
    } else {
      return null;
    }
  }
  return { methods, authoritativeGoogle };
}

export function isVerifiedStudioUser(user: User, config: StudioGoogleAuth): boolean {
  return "publicPassword" in config ? Boolean(combinedIdentityMethods(user)) : isVerifiedStudioGoogleUser(user, config);
}

// Only use the authoritative Auth User for this already-linked account. The
// shared combined-mode proof binds both verified identities to the same UUID
// and email. Unlike ordinary Studio sign-in, vault access also needs Google
// to be authoritative for the paired address.
export function studioVaultIdentityEvidence(user: User, config: StudioGoogleAuth) {
  if (user.identities?.length === 1) return isVerifiedStudioUser(user, config) ? "single" as const : null;
  if (!("publicPassword" in config) || user.identities?.length !== 2) return null;
  const evidence = combinedIdentityMethods(user);
  return evidence?.authoritativeGoogle && evidence.methods.has("oauth") && evidence.methods.has("email")
    ? "verified-google-password-pair" as const : null;
}

type StudioMethod = "oauth" | "email/signup" | "password";

// OAuth freshness is a callback requirement, not a bound on a valid session's
// lifetime. AAL1 is enough to sign in here, not to access privileged routes.
function matchesStudioClaims(input: unknown, config: StudioGoogleAuth, userId: string, now: number, method: StudioMethod) {
  const parsed = claimsSchema.safeParse(input);
  if (!parsed.success) return false;
  const { iss, sub, iat, exp, amr } = parsed.data;
  return iss === config.supabaseUrl + "/auth/v1" && sub === userId &&
    iat * 1_000 >= now - oauthLifetime && iat * 1_000 <= now + clockSkew &&
    exp * 1_000 > now &&
    amr.some(({ method: claimed, timestamp }) => claimed === method &&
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
export function promoteStudioGoogleSession(promotion: Promotion) {
  return promoteStudioSession(promotion, "oauth");
}

export function promoteStudioEmailSignup(promotion: Promotion & { config: PublicGooglePasswordAuth }) {
  return promoteStudioSession(promotion, "email/signup");
}

export function promoteStudioPasswordSession(promotion: Promotion & { config: PublicGooglePasswordAuth }, email: string) {
  return promoteStudioSession(promotion, "password", email);
}

async function promoteStudioSession({ config, exchanged, session, now }: Promotion, method: StudioMethod,
  expectedEmail?: string): Promise<boolean> {
  const verifiedForMethod = (user: User) => {
    if (!("publicPassword" in config)) return method === "oauth" && isVerifiedStudioGoogleUser(user, config);
    const identity = combinedIdentityMethods(user);
    if (!identity) return false;
    if (method !== "oauth") return identity.methods.has("email") &&
      (expectedEmail === undefined || normalizeEmail(user.email) === expectedEmail);
    return identity.methods.has("oauth") && (!identity.methods.has("email") || identity.authoritativeGoogle);
  };
  const candidate = exchanged.session;
  const userId = exchanged.user?.id;
  if (!candidate || !userId || candidate.user?.id !== userId ||
      !candidate.access_token || !candidate.refresh_token) return false;

  const { access_token, refresh_token } = candidate;
  const verified = await session.client.auth.getUser(access_token);
  const user = verified.data.user;
  if (verified.error || !user || user.id !== userId || !verifiedForMethod(user)) return false;

  const signed = await session.client.auth.getClaims(access_token);
  if (signed.error || !matchesStudioClaims(signed.data?.claims, config, userId, now ?? Date.now(), method)) return false;

  // For a valid, unexpired token the SDK gets the authoritative User again
  // and constructs a Supabase-only session with exactly the supplied tokens.
  const promoted = await session.client.auth.setSession({ access_token, refresh_token });
  const promotedSession = promoted.data.session;
  const promotedUser = promoted.data.user;
  return Boolean(
    !promoted.error && promotedUser?.id === userId && verifiedForMethod(promotedUser) &&
    promotedSession?.user?.id === userId && verifiedForMethod(promotedSession.user) &&
    promotedSession.access_token === access_token && promotedSession.refresh_token === refresh_token &&
    promotedSession.provider_token == null && promotedSession.provider_refresh_token == null,
  );
}
