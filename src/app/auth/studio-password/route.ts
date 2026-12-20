import type { NextRequest } from "next/server";
import { z } from "zod";

import { getPublicGooglePasswordAuth, normalizeEmail } from "@/server/auth/config";
import { authRedirect, authUnavailable, loginRedirect, matchesOrigin, readAuthForm, readCallbackValue,
  sameOriginPost } from "@/server/auth/http";
import { promoteStudioEmailSignup, promoteStudioPasswordSession } from "@/server/auth/restricted-google";
import { clearRestrictedSessionCookies, clearStudioEmailVerifierCookies, createStudioEmailExchange,
  hasStudioEmailVerifierCookie, isolatedRestrictedSession } from "@/server/auth/session";
import { accountProfileNames } from "@/services/account-profile";

const path = "/auth/studio-password";
const maxPasswordBytes = 72;
const safePasswordSize = (password: string) => new TextEncoder().encode(password).length <= maxPasswordBytes;
const fields = {
  email: z.string().max(254),
  password: z.string().min(1).max(maxPasswordBytes).refine(safePasswordSize),
};
const formSchema = z.discriminatedUnion("mode", [
  z.strictObject({ ...fields, mode: z.literal("login") }),
  z.strictObject({
    ...fields, mode: z.literal("signup"), ...accountProfileNames.shape,
    password: z.string().min(12).max(maxPasswordBytes).refine(safePasswordSize),
  }),
]);

export async function POST(request: NextRequest) {
  const config = getPublicGooglePasswordAuth();
  if (!config || !sameOriginPost(request, config)) return authUnavailable();
  const form = await readAuthForm(request, 6144);
  if (!form || new Set(form.keys()).size !== form.size) return authUnavailable();
  const parsed = formSchema.safeParse(Object.fromEntries(form));
  const input = parsed.success ? parsed.data : undefined;
  const email = normalizeEmail(input?.email);
  if (!input || !email) return form.get("mode") === "signup" ? authRedirect("/signup?result=failed") : loginRedirect("sign-in-failed");
  if (input.mode === "signup") {
    const response = loginRedirect("studio-email-requested");
    try {
      const exchange = createStudioEmailExchange(config);
      await exchange.client.auth.signUp({
        email, password: input.password,
        options: {
          data: { given_name: input.firstName, family_name: input.lastName },
          emailRedirectTo: config.origin + path,
        },
      });
      // This exchange adapter can only write the pending verifier, never a
      // session, even if upstream was incorrectly configured to auto-confirm.
      return exchange.apply(clearStudioEmailVerifierCookies(request, response));
    } catch {
      return response;
    }
  }

  try {
    const exchange = isolatedRestrictedSession(config);
    const { data, error } = await exchange.client.auth.signInWithPassword({ email, password: input.password });
    const promoted = isolatedRestrictedSession(config);
    if (!error && await promoteStudioPasswordSession({ config, exchanged: data, session: promoted }, email)) {
      return promoted.apply(clearRestrictedSessionCookies(request, authRedirect("/studio")), true);
    }
  } catch {
    // Do not disclose account existence or a supplied address.
  }
  return loginRedirect("sign-in-failed");
}

export async function GET(request: NextRequest) {
  const config = getPublicGooglePasswordAuth();
  if (!config || !matchesOrigin(request, config) || request.nextUrl.pathname !== path) return authUnavailable();
  const failure = () => clearStudioEmailVerifierCookies(request, loginRedirect("studio-email-invalid"));
  const code = readCallbackValue(request, "code");
  if (!code || request.nextUrl.searchParams.size !== 1 || !hasStudioEmailVerifierCookie(request)) return failure();
  try {
    const exchange = createStudioEmailExchange(config, request);
    const { data, error } = await exchange.client.auth.exchangeCodeForSession(code);
    const promoted = isolatedRestrictedSession(config);
    if (error || !await promoteStudioEmailSignup({ config, exchanged: data, session: promoted })) return failure();
    const response = clearStudioEmailVerifierCookies(request,
      clearRestrictedSessionCookies(request, authRedirect("/studio")));
    return promoted.apply(response, true);
  } catch {
    return failure();
  }
}
