import type { NextRequest } from "next/server";

import { getPreviewAuth } from "@/server/auth/config";
import { authRedirect, authUnavailable, loginRedirect, matchesOrigin, readCallbackValue } from "@/server/auth/http";
import { createPreviewSession } from "@/server/auth/session";

export async function GET(request: NextRequest) {
  const config = getPreviewAuth();
  if (!config?.google || !matchesOrigin(request, config)) return authUnavailable();
  const code = readCallbackValue(request, "code");
  if (!code) return loginRedirect("sign-in-failed");

  try {
    const session = createPreviewSession(request, config);
    const { data, error } = await session.client.auth.exchangeCodeForSession(code);
    if (error || !data.session || !data.user) return loginRedirect("sign-in-failed");
    return session.apply(authRedirect("/studio"));
  } catch {
    return loginRedirect("sign-in-failed");
  }
}
