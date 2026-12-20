import "server-only";

import type { User } from "@supabase/supabase-js";

import type { PreviewAuth } from "./config";

export function isSupabaseAuthorizeDestination(url: URL, auth: PreviewAuth) {
  return url.origin === auth.supabaseUrl && url.pathname === "/auth/v1/authorize" &&
    !url.username && !url.password;
}

export function isGooglePkceDestination(url: URL, auth: PreviewAuth, callbackPath: string) {
  const query = url.searchParams;
  return isSupabaseAuthorizeDestination(url, auth) && !url.hash &&
    query.size === 4 && query.get("provider") === "google" &&
    query.get("redirect_to") === auth.origin + callbackPath &&
    query.get("code_challenge_method") === "s256" &&
    /^[A-Za-z0-9_-]{43}$/u.test(query.get("code_challenge") ?? "");
}

// Call only on the authoritative Supabase User. This matches the provider
// link, not account eligibility: callers still apply their own confirmation,
// email and ownership rules.
export function singleGoogleIdentity(user: User, expectedSubject?: string) {
  const identities = user.identities;
  const providers = user.app_metadata?.providers;
  if (user.app_metadata?.provider !== "google" ||
      !Array.isArray(providers) || providers.length !== 1 || providers[0] !== "google" ||
      !Array.isArray(identities) || identities.length !== 1) return null;
  const identity = identities[0];
  return identity?.provider === "google" && identity.user_id === user.id &&
    typeof identity.id === "string" && identity.id.length > 0 && identity.identity_data?.sub === identity.id &&
    (expectedSubject === undefined || identity.id === expectedSubject) ? identity : null;
}
