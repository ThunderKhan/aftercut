import type { NextRequest } from "next/server";

import { removeEmailChallenge } from "@/server/auth/challenge";
import { getPreviewAuth, getRestrictedGoogleAuth } from "@/server/auth/config";
import { clearSignup, consumeSignup } from "@/server/auth/google-signup";
import { authUnavailable, loginRedirect, sameOriginPost } from "@/server/auth/http";
import { clearPreviewSessionCookies, clearRestrictedSessionCookies, createPreviewSession, createRestrictedSession } from "@/server/auth/session";

export async function POST(request: NextRequest) {
  const restricted = getRestrictedGoogleAuth();
  if (restricted) {
    if (!sameOriginPost(request, restricted)) return authUnavailable();
    let result: "signed-out" | "sign-out-unconfirmed" = "sign-out-unconfirmed";
    try {
      const session = createRestrictedSession(request, restricted);
      const { error } = await session.client.auth.signOut({ scope: "local" });
      if (!error) result = "signed-out";
    } catch {
      // The local cookie is still removed if revocation cannot be confirmed.
    }
    return clearRestrictedSessionCookies(request, loginRedirect(result));
  }

  const config = getPreviewAuth();
  if (!config || !sameOriginPost(request, config)) return authUnavailable();
  consumeSignup(request);
  let result: "signed-out" | "sign-out-unconfirmed" = "sign-out-unconfirmed";
  try {
    const session = createPreviewSession(request, config);
    const { error } = await session.client.auth.signOut({ scope: "local" });
    if (!error) result = "signed-out";
  } catch {
    // Local cookie teardown still applies even if remote revocation failed.
  }
  return clearSignup(removeEmailChallenge(clearPreviewSessionCookies(request, loginRedirect(result))));
}
