import type { NextRequest } from "next/server";

import { normalizeEmail } from "@/server/auth/config";
import { authRedirect, authUnavailable, readAuthForm } from "@/server/auth/http";
import { clearRestrictedSessionCookies, clearStudioEmailVerifierCookies } from "@/server/auth/session";
import { clearSecurityCookie, confirmPath, credentialForm, currentCredentialsUser, getStudioCredentialsConfig,
  nativeCredentialsUser, reauthenticateCredentials, replaceSecurityIntent, revokeCredentialSession,
  securityPath, setSecurityCookie, takeSecurityIntent } from "@/server/auth/studio-credentials";
import { sameOwnerOrigin } from "@/server/auth/verified-owner";

export const runtime = "nodejs";

export async function POST(request: NextRequest) {
  const config = getStudioCredentialsConfig();
  if (!config || !sameOwnerOrigin(request, config)) return authUnavailable();
  const form = await readAuthForm(request, 4096);
  if (!form || new Set(form.keys()).size !== form.size) return authUnavailable();
  const parsed = credentialForm.safeParse(Object.fromEntries(form));
  const fail = () => authRedirect(securityPath + "?result=unconfirmed");
  if (!parsed.success) return fail();
  const input = parsed.data;

  try {
    const user = await currentCredentialsUser(request, config);
    if (!user || (input.action === "change-email" && !nativeCredentialsUser(user, config, true))) return fail();
    const email = input.action === "change-email" ? normalizeEmail(input.email) : undefined;
    if (input.action === "change-email" && (!email || email === normalizeEmail(user.email))) return fail();
    if (input.action === "change-password" && input.password !== input.confirm) return fail();
    const session = await reauthenticateCredentials(user, input.currentPassword, config);
    if (!session) return fail();
    let keepEmail = false;
    try {
      if (input.action === "change-email" && email) {
        const response = authRedirect(securityPath + "?result=email-requested");
        const intent = replaceSecurityIntent(request, config, { email, subject: user.id, session });
        if (!intent) return response;
        keepEmail = true;
        try { await session.client.auth.updateUser({ email }, { emailRedirectTo: config.origin + confirmPath }); }
        catch { /* neutral when an address cannot be changed */ }
        return setSecurityCookie(response, intent);
      }
      if (input.action !== "change-password") return fail();
      const updated = await session.client.auth.updateUser({
        password: input.password, current_password: input.currentPassword,
      });
      if (updated.error || updated.data.user?.id !== user.id || !nativeCredentialsUser(updated.data.user, config)) return fail();
      takeSecurityIntent(request, config);
      return clearSecurityCookie(clearStudioEmailVerifierCookies(request,
        clearRestrictedSessionCookies(request, authRedirect(securityPath + "?result=password-updated"))));
    } finally {
      // Signing out would clear the pending PKCE slot, so defer it for email.
      if (!keepEmail) await revokeCredentialSession(session);
    }
  } catch {
    return fail();
  }
}
