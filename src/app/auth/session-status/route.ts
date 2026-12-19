import { type NextRequest, NextResponse } from "next/server";

import { getPreviewAuth } from "@/server/auth/config";
import { hasMfaSessionCookie } from "@/server/auth/mfa-local";
import { createPreviewSession } from "@/server/auth/session";
import { sameOwnerOrigin } from "@/server/auth/verified-owner";

export const dynamic = "force-dynamic";
const cacheControl = "private, no-store, max-age=0";

function status(signedIn: boolean) {
  return NextResponse.json({ signedIn }, { headers: {
    "Cache-Control": cacheControl, "Referrer-Policy": "no-referrer",
    "X-Content-Type-Options": "nosniff", "X-Robots-Tag": "noindex, nofollow",
  } });
}

// Presentation hint for the profile menu only. Never grants access to any account resource.
export async function GET(request: NextRequest) {
  const config = getPreviewAuth();
  if (!config || !sameOwnerOrigin(request, config) || !hasMfaSessionCookie(request)) return status(false);

  try {
    const session = createPreviewSession(request, config);
    const { data: { user }, error } = await session.client.auth.getUser();
    if (error || !user?.confirmed_at || user.is_anonymous !== false) return status(false);
    const response = session.apply(status(true), true);
    response.headers.set("Cache-Control", cacheControl);
    return response;
  } catch {
    return status(false);
  }
}
