import type { NextRequest } from "next/server";

import { getPreviewAuth } from "@/server/auth/config";
import { authRedirect, authUnavailable, loginRedirect, sameOriginPost } from "@/server/auth/http";
import { createPreviewSession } from "@/server/auth/session";

export async function POST(request: NextRequest) {
  const config = getPreviewAuth();
  if (!config?.google || !sameOriginPost(request, config)) return authUnavailable();
  try {
    const session = createPreviewSession(request, config);
    const { data, error } = await session.client.auth.signInWithOAuth({
      provider: "google",
      options: { redirectTo: config.origin + "/auth/callback" },
    });
    if (error || !data.url) return loginRedirect("sign-in-failed");
    const url = new URL(data.url);
    if (url.origin !== config.supabaseUrl || url.pathname !== "/auth/v1/authorize" ||
        url.username || url.password) return loginRedirect("sign-in-failed");
    return session.apply(authRedirect(url.toString()));
  } catch {
    return loginRedirect("sign-in-failed");
  }
}
