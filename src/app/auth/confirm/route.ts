import type { NextRequest } from "next/server";

import { matchesEmailChallenge, removeEmailChallenge } from "@/server/auth/challenge";
import { getPreviewAuth, normalizeEmail } from "@/server/auth/config";
import { authRedirect, authUnavailable, loginRedirect, matchesOrigin, readCallbackValue } from "@/server/auth/http";
import { createPreviewSession } from "@/server/auth/session";

export async function GET(request: NextRequest) {
  const config = getPreviewAuth();
  if (!config?.emailRecipient || !matchesOrigin(request, config) ||
      request.headers.get("host") !== new URL(config.origin).host) return authUnavailable();
  const tokenHash = readCallbackValue(request, "token_hash");
  const type = request.nextUrl.searchParams.getAll("type");
  if (!tokenHash || type.length !== 1 || type[0] !== "email" || !matchesEmailChallenge(request)) {
    return loginRedirect("sign-in-failed");
  }

  try {
    const session = createPreviewSession(request, config);
    const { data, error } = await session.client.auth.verifyOtp({ token_hash: tokenHash, type: "email" });
    if (error || !data.session || normalizeEmail(data.user?.email) !== config.emailRecipient) {
      return loginRedirect("sign-in-failed");
    }
    return removeEmailChallenge(session.apply(authRedirect("/studio")));
  } catch {
    return loginRedirect("sign-in-failed");
  }
}
