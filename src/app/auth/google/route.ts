import type { NextRequest } from "next/server";

import { getPreviewAuth, getStudioGoogleAuth } from "@/server/auth/config";
import { isGooglePkceDestination, isSupabaseAuthorizeDestination } from "@/server/auth/google-oauth";
import { authRedirect, authUnavailable, loginRedirect, sameOriginPost } from "@/server/auth/http";
import { clearRestrictedSessionCookies, createPreviewSession, isolatedRestrictedSession } from "@/server/auth/session";

const callbackPath = "/auth/callback";

export async function POST(request: NextRequest) {
  const studio = getStudioGoogleAuth();
  const config = studio ?? getPreviewAuth();
  if (!config?.google || !sameOriginPost(request, config)) return authUnavailable();
  try {
    const session = studio ? isolatedRestrictedSession(studio) : createPreviewSession(request, config);
    const { data, error } = await session.client.auth.signInWithOAuth({
      provider: "google",
      options: { redirectTo: config.origin + callbackPath },
    });
    if (error || !data.url) return loginRedirect("sign-in-failed");
    const url = new URL(data.url);
    const validDestination = studio
      ? isGooglePkceDestination(url, studio, callbackPath)
      : isSupabaseAuthorizeDestination(url, config);
    if (!validDestination) return loginRedirect("sign-in-failed");
    const response = authRedirect(url.toString());
    return session.apply(studio ? clearRestrictedSessionCookies(request, response, true) : response);
  } catch {
    return loginRedirect("sign-in-failed");
  }
}
