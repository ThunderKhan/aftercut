import type { NextRequest } from "next/server";

import { getPreviewAuth, getRestrictedGoogleAuth } from "@/server/auth/config";
import { authRedirect, authUnavailable, loginRedirect, matchesOrigin, readCallbackValue } from "@/server/auth/http";
import { promoteRestrictedGoogleSession } from "@/server/auth/restricted-google";
import { clearRestrictedSessionCookies, createPreviewSession, createRestrictedSession,
  hasRestrictedVerifierCookie, isolatedRestrictedSession } from "@/server/auth/session";

export async function GET(request: NextRequest) {
  const restricted = getRestrictedGoogleAuth();
  if (restricted) {
    if (!matchesOrigin(request, restricted) || request.nextUrl.pathname !== "/auth/callback") return authUnavailable();
    const failure = () => clearRestrictedSessionCookies(request, loginRedirect("sign-in-failed"), true);
    const code = readCallbackValue(request, "code");
    if (!code || request.nextUrl.searchParams.size !== 1 || !hasRestrictedVerifierCookie(request)) return failure();
    try {
      const exchange = createRestrictedSession(request, restricted);
      const { data, error } = await exchange.client.auth.exchangeCodeForSession(code);
      if (error) return failure();
      const promoted = isolatedRestrictedSession(restricted);
      if (!await promoteRestrictedGoogleSession({ config: restricted, exchanged: data, session: promoted })) {
        return failure();
      }
      // A returning browser may have more session chunks than the new cookie.
      // Clear only this namespace first, then replace the current session chunks.
      const response = clearRestrictedSessionCookies(request, authRedirect("/studio"));
      return promoted.apply(response, true);
    } catch {
      return failure();
    }
  }

  const config = getPreviewAuth();
  if (!config?.google || !matchesOrigin(request, config)) return authUnavailable();
  const code = readCallbackValue(request, "code");
  if (!code) return loginRedirect("sign-in-failed");

  let session: ReturnType<typeof createPreviewSession> | undefined;
  try {
    session = createPreviewSession(request, config);
    const { data, error } = await session.client.auth.exchangeCodeForSession(code);
    if (error || !data.session || !data.user) {
      return session.applyVerifierCleanup(loginRedirect("sign-in-failed"));
    }
    return session.apply(authRedirect("/studio"));
  } catch {
    const response = loginRedirect("sign-in-failed");
    return session?.applyVerifierCleanup(response) ?? response;
  }
}
