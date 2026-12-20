import type { NextRequest } from "next/server";

import { removeEmailChallenge } from "@/server/auth/challenge";
import { getPreviewAuth, getStudioGoogleAuth } from "@/server/auth/config";
import { clearSignup, consumeSignup } from "@/server/auth/google-signup";
import { authUnavailable, loginRedirect, sameOriginPost } from "@/server/auth/http";
import { clearPreviewSessionCookies, clearRestrictedSessionCookies, clearStudioEmailVerifierCookies, createPreviewSession, createRestrictedSession } from "@/server/auth/session";

async function revokeLocalSession(
  createSession: () => ReturnType<typeof createPreviewSession>,
): Promise<"signed-out" | "sign-out-unconfirmed"> {
  try {
    const { error } = await createSession().client.auth.signOut({ scope: "local" });
    if (!error) return "signed-out";
  } catch {
    // The caller always removes its local cookies, even if revocation cannot be confirmed.
  }
  return "sign-out-unconfirmed";
}

export async function POST(request: NextRequest) {
  const studioGoogle = getStudioGoogleAuth();
  if (studioGoogle) {
    if (!sameOriginPost(request, studioGoogle)) return authUnavailable();
    const result = await revokeLocalSession(() => createRestrictedSession(request, studioGoogle));
    const response = clearRestrictedSessionCookies(request, loginRedirect(result));
    return "publicPassword" in studioGoogle ? clearStudioEmailVerifierCookies(request, response) : response;
  }

  const config = getPreviewAuth();
  if (!config || !sameOriginPost(request, config)) return authUnavailable();
  consumeSignup(request);
  const result = await revokeLocalSession(() => createPreviewSession(request, config));
  return clearSignup(removeEmailChallenge(clearPreviewSessionCookies(request, loginRedirect(result))));
}
