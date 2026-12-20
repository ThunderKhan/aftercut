import type { NextRequest } from "next/server";

import { getPreviewAuth, getStudioGoogleAuth } from "@/server/auth/config";
import { authJson, authNoStore } from "@/server/auth/http";
import { hasMfaSessionCookie } from "@/server/auth/mfa-local";
import { isVerifiedStudioGoogleUser } from "@/server/auth/restricted-google";
import { createPreviewSession, createRestrictedSession, hasRestrictedSessionCookie } from "@/server/auth/session";
import { sameOwnerOrigin } from "@/server/auth/verified-owner";

export const dynamic = "force-dynamic";

function status(signedIn: boolean, access?: "studio") {
  return authJson(access ? { signedIn, access } : { signedIn });
}

// Presentation hint for the profile menu only. Never grants access to any account resource.
export async function GET(request: NextRequest) {
  const studioGoogle = getStudioGoogleAuth();
  const config = studioGoogle ?? getPreviewAuth();
  if (!config || !sameOwnerOrigin(request, config) ||
      !(studioGoogle ? hasRestrictedSessionCookie(request) : hasMfaSessionCookie(request))) return status(false);

  try {
    const session = studioGoogle
      ? createRestrictedSession(request, studioGoogle)
      : createPreviewSession(request, config);
    const { data: { user }, error } = await session.client.auth.getUser();
    // The same cookie can outlive a mode change, but cannot retain old access.
    if (error || !user || (studioGoogle
      ? !isVerifiedStudioGoogleUser(user, studioGoogle)
      : !user.confirmed_at || user.is_anonymous !== false)) return status(false);
    const response = session.apply(status(true, studioGoogle ? "studio" : undefined), true);
    response.headers.set("Cache-Control", authNoStore);
    return response;
  } catch {
    return status(false);
  }
}
