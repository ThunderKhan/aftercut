import type { NextRequest } from "next/server";

import { getPreviewAuth, getRestrictedGoogleAuth } from "@/server/auth/config";
import { authRedirect, authUnavailable, loginRedirect, sameOriginPost } from "@/server/auth/http";
import { clearRestrictedSessionCookies, createPreviewSession, isolatedRestrictedSession } from "@/server/auth/session";

export async function POST(request: NextRequest) {
  const restricted = getRestrictedGoogleAuth();
  const config = restricted ?? getPreviewAuth();
  if (!config?.google || !sameOriginPost(request, config)) return authUnavailable();
  try {
    const session = restricted ? isolatedRestrictedSession(restricted) : createPreviewSession(request, config);
    const { data, error } = await session.client.auth.signInWithOAuth({
      provider: "google",
      options: { redirectTo: config.origin + "/auth/callback" },
    });
    if (error || !data.url) return loginRedirect("sign-in-failed");
    const url = new URL(data.url);
    if (url.origin !== config.supabaseUrl || url.pathname !== "/auth/v1/authorize" ||
        url.username || url.password) return loginRedirect("sign-in-failed");
    if (restricted) {
      const query = url.searchParams;
      if (url.hash || query.size !== 4 || query.get("provider") !== "google" ||
          query.get("redirect_to") !== config.origin + "/auth/callback" ||
          query.get("code_challenge_method") !== "s256" ||
          !/^[A-Za-z0-9_-]{43}$/u.test(query.get("code_challenge") ?? "")) {
        return loginRedirect("sign-in-failed");
      }
    }
    const response = authRedirect(url.toString());
    return session.apply(restricted ? clearRestrictedSessionCookies(request, response, true) : response);
  } catch {
    return loginRedirect("sign-in-failed");
  }
}
