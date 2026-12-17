import type { NextRequest } from "next/server";

import { makeEmailChallenge, setEmailChallenge } from "@/server/auth/challenge";
import { getPreviewAuth, normalizeEmail } from "@/server/auth/config";
import { authUnavailable, loginRedirect, readEmailParameter, sameOriginPost } from "@/server/auth/http";
import { createPreviewSession } from "@/server/auth/session";

export async function POST(request: NextRequest) {
  const config = getPreviewAuth();
  if (!config?.emailRecipient || !sameOriginPost(request, config) ||
      request.headers.get("host") !== new URL(config.origin).host) return authUnavailable();

  // Limit this operator preview to one pre-created address; do not create a new account via this route.
  const email = normalizeEmail(await readEmailParameter(request));
  if (email !== config.emailRecipient) return loginRedirect("email-requested");
  try {
    const session = createPreviewSession(request, config);
    const challenge = makeEmailChallenge();
    const { error } = await session.client.auth.signInWithOtp({
      email,
      options: { shouldCreateUser: false, emailRedirectTo: config.origin + "/auth/confirm?challenge=" + challenge },
    });
    return error ? loginRedirect("email-failed") : setEmailChallenge(loginRedirect("email-requested"), challenge);
  } catch {
    return loginRedirect("email-failed");
  }
}
