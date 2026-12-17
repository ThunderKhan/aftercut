import type { NextRequest } from "next/server";

import { clearSignup, consumeSignup, getSignupConfig, signupCallback, startSignup, validGoogleDestination } from "@/server/auth/google-signup";
import { authRedirect, authUnavailable } from "@/server/auth/http";
import { hasMfaSessionCookie, mfaDirectoryReady } from "@/server/auth/mfa-local";
import { isolatedSignupSession } from "@/server/auth/session";
import { sameOwnerOrigin } from "@/server/auth/verified-owner";

export async function POST(request: NextRequest) {
  const config = getSignupConfig();
  if (!config || !sameOwnerOrigin(request, config.auth) || !await mfaDirectoryReady()) return authUnavailable();
  consumeSignup(request);
  const failure = () => clearSignup(authRedirect("/signup?result=failed"));
  if (hasMfaSessionCookie(request)) return clearSignup(authRedirect("/profile"));

  try {
    const session = isolatedSignupSession(config.auth);
    const { data, error } = await session.client.auth.signInWithOAuth({
      provider: "google",
      options: { redirectTo: config.auth.origin + signupCallback },
    });
    if (error || !data.url || !data.flowId || !/^[A-Za-z0-9_-]{8,64}$/u.test(data.flowId)) return failure();
    const url = new URL(data.url);
    const verifier = session.verifier(data.flowId);
    if (!verifier || !validGoogleDestination(url, config.auth)) return failure();
    return startSignup(authRedirect(url.toString()), config, data.flowId, verifier) ?? failure();
  } catch {
    return failure();
  }
}
