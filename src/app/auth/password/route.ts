import type { NextRequest } from "next/server";
import { z } from "zod";

import { makeEmailChallenge, setEmailChallenge } from "@/server/auth/challenge";
import { getPasswordAuth, normalizeEmail } from "@/server/auth/config";
import { authRedirect, authUnavailable, loginRedirect, readAuthForm } from "@/server/auth/http";
import { hasMfaSessionCookie } from "@/server/auth/mfa-local";
import { isolatedSignupSession } from "@/server/auth/session";
import { sameOwnerOrigin } from "@/server/auth/verified-owner";
import { accountProfileNames } from "@/services/account-profile";

const credentials = z.strictObject({
  mode: z.literal("login"),
  email: z.string().max(254),
  password: z.string().min(1).max(256),
});
const formSchema = z.discriminatedUnion("mode", [
  credentials,
  credentials.extend({
    mode: z.literal("signup"),
    password: credentials.shape.password.min(8),
    ...accountProfileNames.shape,
  }),
]);

export async function POST(request: NextRequest) {
  const auth = getPasswordAuth();
  if (!auth || !sameOwnerOrigin(request, auth)) return authUnavailable();
  const form = await readAuthForm(request, 6144);
  if (!form || new Set(form.keys()).size !== form.size) return authUnavailable();

  const failure = () => form.get("mode") === "signup"
    ? authRedirect("/signup?result=failed") : loginRedirect("sign-in-failed");
  const parsed = formSchema.safeParse(Object.fromEntries(form));
  if (!parsed.success || normalizeEmail(parsed.data.email) !== auth.emailRecipient ||
      hasMfaSessionCookie(request)) return failure();

  const input = parsed.data;
  const email = auth.emailRecipient;
  try {
    const session = isolatedSignupSession(auth);
    if (input.mode === "signup") {
      const challenge = makeEmailChallenge();
      const { error } = await session.client.auth.signUp({
        email,
        password: input.password,
        options: {
          data: { given_name: input.firstName, family_name: input.lastName },
          emailRedirectTo: auth.origin + "/auth/confirm?challenge=" + challenge,
        },
      });
      // Never promote a signup response to a session, even on auto-confirm.
      // The existing browser-bound email callback verifies the recipient.
      if (error) return failure();
      return setEmailChallenge(loginRedirect("confirm-email"), challenge);
    }

    const { data, error } = await session.client.auth.signInWithPassword({ email, password: input.password });
    const user = data.user;
    if (error || !data.session || !user?.email_confirmed_at || user.is_anonymous !== false ||
        user.id !== data.session.user.id || normalizeEmail(user.email) !== email ||
        user.identities?.length !== 1 || user.identities[0]?.provider !== "email") return failure();
    return session.applySession(authRedirect("/studio"));
  } catch {
    return failure();
  }
}
