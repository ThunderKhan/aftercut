import type { NextRequest } from "next/server";

import { approvedGoogleUser, clearSignup, consumeSignup, getSignupConfig, matchesSignupClaims, signupCallback } from "@/server/auth/google-signup";
import { authRedirect, authUnavailable, matchesOrigin, readCallbackValue } from "@/server/auth/http";
import { hasMfaSessionCookie, mfaDirectoryReady } from "@/server/auth/mfa-local";
import { isolatedSignupSession } from "@/server/auth/session";

export async function GET(request: NextRequest) {
  const config = getSignupConfig();
  if (!config || !matchesOrigin(request, config.auth) || request.nextUrl.pathname !== signupCallback ||
      request.headers.get("host") !== new URL(config.auth.origin).host) return authUnavailable();

  // Consume before the first await, even on denial or a malformed return.
  const intent = consumeSignup(request, config);
  const failure = () => clearSignup(authRedirect("/signup?result=failed"));
  const code = readCallbackValue(request, "code");
  if (!intent || !code || request.nextUrl.searchParams.size !== 1 ||
      hasMfaSessionCookie(request) || !await mfaDirectoryReady()) return failure();

  try {
    const exchange = isolatedSignupSession(config.auth, intent);
    const { data, error } = await exchange.client.auth.exchangeCodeForSession(code, { flowId: intent.flowId });
    if (error || !data.session || !data.user || data.user.id !== data.session.user.id) return failure();

    const { access_token, refresh_token } = data.session;
    const verified = await exchange.client.auth.getUser(access_token);
    const user = verified.data.user;
    if (verified.error || !user || user.id !== data.user.id || !approvedGoogleUser(user, config)) return failure();
    const signed = await exchange.client.auth.getClaims(access_token);
    if (signed.error || !matchesSignupClaims(signed.data?.claims, config.auth, user.id, intent.started)) return failure();

    // Promote only the verified Supabase session. No Google provider tokens,
    // verifier slots or OAuth response metadata are copied to the browser.
    const promoted = isolatedSignupSession(config.auth);
    const result = await promoted.client.auth.setSession({ access_token, refresh_token });
    if (result.error || result.data.user?.id !== user.id || !approvedGoogleUser(result.data.user, config) ||
        result.data.session?.access_token !== access_token) return failure();
    return clearSignup(promoted.applySession(authRedirect("/profile")));
  } catch {
    return failure();
  }
}
