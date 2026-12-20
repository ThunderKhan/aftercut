import type { NextRequest } from "next/server";

import { authRedirect, authUnavailable, matchesOrigin, readCallbackValue } from "@/server/auth/http";
import { clearRestrictedSessionCookies, clearStudioEmailVerifierCookies } from "@/server/auth/session";
import { clearSecurityCookie, confirmPath, getStudioCredentialsConfig, revokeCredentialSession, securityIntent,
  securityPath, takeSecurityIntent, verifyCredentialProof } from "@/server/auth/studio-credentials";

export const runtime = "nodejs";

export async function GET(request: NextRequest) {
  const config = getStudioCredentialsConfig();
  if (!config || !matchesOrigin(request, config) || request.nextUrl.pathname !== confirmPath) return authUnavailable();
  const fail = () => clearSecurityCookie(authRedirect(securityPath + "?result=unconfirmed"));
  const pending = securityIntent(request, config)?.intent;
  if (!pending) return fail();
  const code = readCallbackValue(request, "code");
  // The first secure-email link returns a message, not an auth code. Do
  // not trust that message as evidence or consume the pending verifier.
  if (!code || request.nextUrl.searchParams.size !== 1) return authRedirect(securityPath + "?result=email-requested");
  const intent = takeSecurityIntent(request, config);
  if (!intent || intent !== pending) return fail();

  try {
    const exchanged = await intent.session.client.auth.exchangeCodeForSession(code);
    if (exchanged.error || !exchanged.data.session ||
        !await verifyCredentialProof(intent.session, exchanged.data.user, config, intent)) return fail();
    return clearSecurityCookie(clearStudioEmailVerifierCookies(request,
      clearRestrictedSessionCookies(request, authRedirect(securityPath + "?result=email-updated"))));
  } catch {
    return fail();
  } finally {
    await revokeCredentialSession(intent.session);
  }
}
