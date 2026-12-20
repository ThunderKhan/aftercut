import type { Session, User } from "@supabase/supabase-js";
import { expect, test, vi } from "vitest";

import { previewOrigin, type RestrictedGoogleAuth } from "@/server/auth/config";
import { isApprovedRestrictedGoogleUser, promoteRestrictedGoogleSession } from "@/server/auth/restricted-google";

vi.mock("server-only", () => ({}));

const subject = "123456789012345678901";
const email = "reviewer@example.invalid";
const userId = "00000000-0000-4000-8000-000000000001";
const otherUser = "00000000-0000-4000-8000-000000000002";
const config: RestrictedGoogleAuth = {
  origin: previewOrigin,
  supabaseUrl: "https://fixture-project.invalid",
  key: "fixture",
  google: true,
  emailRecipient: undefined,
  restricted: { subject, email },
};
const clock = 1_800_000_000;
const confirmedAt = new Date(clock * 1000 - 86400 * 1000).toISOString();
const identity = {
  provider: "google", id: subject, user_id: userId,
  identity_id: "00000000-0000-4000-8000-000000000003",
  identity_data: { sub: subject, email, email_verified: true },
};
const user: User = {
  id: userId, email, created_at: confirmedAt, confirmed_at: confirmedAt, email_confirmed_at: confirmedAt,
  app_metadata: { provider: "google", providers: ["google"] }, user_metadata: {},
  aud: "authenticated", is_anonymous: false, identities: [identity],
};
const supabaseSession: Session = {
  access_token: "mock-at", refresh_token: "mock-rt",
  expires_in: 1800, expires_at: clock + 1800, token_type: "bearer", user,
};
const providerTokens = { provider_token: "mock-g-at", provider_refresh_token: "mock-g-rt" };

test("requires the matching provider identity and confirmed email, with canonical email casing", () => {
  const capitalized = { ...identity, identity_data: { ...identity.identity_data, email: email.toUpperCase() } };
  expect(isApprovedRestrictedGoogleUser({ ...user, email: email.toUpperCase(), identities: [capitalized] }, config)).toBe(true);
});

const unconfirmed = { ...user };
delete unconfirmed.email_confirmed_at;

test("an unconfirmed user cannot qualify", () => {
  expect(isApprovedRestrictedGoogleUser(unconfirmed, config)).toBe(false);
});

test.each([
  { is_anonymous: true },
  { confirmed_at: "" },
  { email: "someone-else@example.invalid" },
  { app_metadata: { provider: "email", providers: ["email", "google"] } },
  { identities: [identity, { ...identity, provider: "email" }] },
  { identities: [{ ...identity, id: identity.identity_id }] },
  { identities: [{ ...identity, user_id: otherUser }] },
  { identities: [{ ...identity, identity_data: { ...identity.identity_data, sub: otherUser } }] },
  { identities: [{ ...identity, identity_data: { ...identity.identity_data, email: "wrong@example.invalid" } }] },
  { identities: [{ ...identity, identity_data: { ...identity.identity_data, email_verified: "true" } }] },
  { identities: [{ ...identity, identity_data: {} }], user_metadata: identity.identity_data },
])("rejects a conflicting or unverified identity: %j", (override: Partial<User>) => {
  expect(isApprovedRestrictedGoogleUser({ ...user, ...override }, config)).toBe(false);
});

const claims = {
  iss: config.supabaseUrl + "/auth/v1",
  sub: userId, session_id: otherUser,
  role: "authenticated", aud: "authenticated", is_anonymous: false, aal: "aal1",
  iat: clock, exp: clock + 1800, amr: [{ method: "oauth", timestamp: clock }],
};

function inputs(options?: { claims?: Partial<typeof claims>; verified?: User; promoted?: Session }) {
  const auth = {
    getUser: vi.fn(async (accessToken: string) => {
      expect(accessToken).toBe(supabaseSession.access_token);
      return { data: { user: options?.verified ?? user }, error: null };
    }),
    getClaims: vi.fn(async (accessToken: string) => {
      expect(accessToken).toBe(supabaseSession.access_token);
      return { data: { claims: { ...claims, ...options?.claims } }, error: null };
    }),
    setSession: vi.fn(async (tokens: Pick<Session, "access_token" | "refresh_token">) => {
      expect(tokens).toStrictEqual({
        access_token: supabaseSession.access_token, refresh_token: supabaseSession.refresh_token,
      });
      return { data: { user: options?.promoted?.user ?? user, session: options?.promoted ?? supabaseSession }, error: null };
    }),
  };
  const input: Parameters<typeof promoteRestrictedGoogleSession>[0] = {
    config, now: clock * 1000, exchanged: { user, session: { ...supabaseSession, ...providerTokens } },
    session: { client: { auth } } as unknown as Parameters<typeof promoteRestrictedGoogleSession>[0]["session"],
  };
  return { auth, input };
}

test("promotes only the revalidated Supabase tokens from an OAuth exchange", async () => {
  const { auth, input } = inputs();
  await expect(promoteRestrictedGoogleSession(input)).resolves.toBe(true);
  expect(auth.getUser).toHaveBeenCalledTimes(1);
  expect(auth.getClaims).toHaveBeenCalledTimes(1);
  expect(auth.setSession).toHaveBeenCalledTimes(1);
});

test("does not trust the exchange's User if authenticated getUser disagrees", async () => {
  const { auth, input } = inputs({ verified: { ...user, id: otherUser } });
  await expect(promoteRestrictedGoogleSession(input)).resolves.toBe(false);
  expect(auth.getClaims).not.toHaveBeenCalled();
  expect(auth.setSession).not.toHaveBeenCalled();
});

test.each([
  { iss: "https://wrong-project.invalid/auth/v1" },
  { sub: otherUser },
  { iat: clock - 1201 },
  { exp: clock },
  { role: "service_role" },
  { session_id: "" },
  { amr: [{ method: "password", timestamp: clock }] },
  { amr: [{ method: "oauth", timestamp: clock - 1201 }] },
  { amr: [{ method: "oauth", timestamp: clock + 6 }] },
])("a mismatched, stale or non-OAuth claim cannot promote: %j", async (override: Partial<typeof claims>) => {
  const { auth, input } = inputs({ claims: override });
  await expect(promoteRestrictedGoogleSession(input)).resolves.toBe(false);
  expect(auth.setSession).not.toHaveBeenCalled();
});

test.each([
  { ...providerTokens },
  { refresh_token: "different-refresh" },
  { user: unconfirmed },
])("rejects a substituted or unsanitized final session: %j", async (override: Partial<Session>) => {
  const { input } = inputs({ promoted: { ...supabaseSession, ...override } });
  await expect(promoteRestrictedGoogleSession(input)).resolves.toBe(false);
});
