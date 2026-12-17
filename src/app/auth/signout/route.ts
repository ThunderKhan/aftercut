import type { NextRequest } from "next/server";

import { removeEmailChallenge } from "@/server/auth/challenge";
import { getPreviewAuth } from "@/server/auth/config";
import { authUnavailable, loginRedirect, sameOriginPost } from "@/server/auth/http";
import { createPreviewSession } from "@/server/auth/session";

export async function POST(request: NextRequest) {
  const config = getPreviewAuth();
  if (!config || !sameOriginPost(request, config)) return authUnavailable();
  try {
    const session = createPreviewSession(request, config);
    const { error } = await session.client.auth.signOut({ scope: "local" });
    if (error) return loginRedirect("sign-out-failed");
    return removeEmailChallenge(session.apply(loginRedirect("signed-out")));
  } catch {
    return loginRedirect("sign-out-failed");
  }
}
