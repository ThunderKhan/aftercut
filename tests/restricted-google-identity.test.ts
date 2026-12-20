import type { Session, User } from "@supabase/supabase-js";
import { expect, test, vi } from "vitest";

import { previewOrigin, type PreviewAuth, type PublicGoogleAuth, type RestrictedGoogleAuth, type StudioGoogleAuth } from "@/server/auth/config";
import { isVerifiedStudioGoogleUser, promoteStudioGoogleSession } from "@/server/auth/restricted-google";

vi.mock("server-only", () => ({}));

const subject = "123456789012345678901";
const email = "reviewer@example.invalid";
const userId = "00000000-0000-4000-8000-000000000001";
const otherUser = "00000000-0000-4000-8000-000000000002";
const preview: PreviewAuth = {
  origin: previewOrigin,
  supabaseUrl: "https://fixture-project.invalid",
  key: "fixture",
  google: true,
  emailRecipient: undefined,
};
const config: RestrictedGoogleAuth = { ...preview, restricted: { subject, email } };
const publicConfig: PublicGoogleAuth = { ...preview, publicGoogle: true };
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
  expect(isVerifiedStudioGoogleUser({ ...user, email: email.toUpperCase(), identities: [capitalized] }, config)).toBe(true);
});

const otherEmail = "another-reviewer@example.invalid";
function publicUser(googleSubject = "Opaque-Subject:Reviewer_02", providerEmail = otherEmail): User {
  return {
    ...user, email: providerEmail,
    identities: [{ ...identity, id: googleSubject, identity_data: { sub: googleSubject, email: providerEmail, email_verified: true } }],
  };
}

test("public Studio admits verified Google subjects without reinterpreting the restricted allowlist", () => {
  expect(isVerifiedStudioGoogleUser(user, publicConfig)).toBe(true);
  expect(isVerifiedStudioGoogleUser(publicUser(), publicConfig)).toBe(true);
  expect(isVerifiedStudioGoogleUser(publicUser("A".repeat(255)), publicConfig)).toBe(true);
  expect(isVerifiedStudioGoogleUser(publicUser(), config)).toBe(false);
  expect(isVerifiedStudioGoogleUser(publicUser(subject), config)).toBe(false);
  const differentSubject = publicUser("Other-subject");
  expect(isVerifiedStudioGoogleUser({
    ...differentSubject, email, identities: [{
      ...identity, id: "Other-subject", identity_data: { ...identity.identity_data, sub: "Other-subject" },
    }],
  }, config)).toBe(false);
});

test.each(["", "contains space", "line\nbreak", "nonascii-\u00e9", "A".repeat(256)])(
  "public Studio denies a noncanonical Google subject: %j",
  badSubject => expect(isVerifiedStudioGoogleUser(publicUser(badSubject), publicConfig)).toBe(false),
);

test("public email matching is aligned with the policy for verified non-ASCII local parts", () => {
  const candidate = publicUser(subject, "RÉViewer@EXAMPLE.invalid");
  expect(isVerifiedStudioGoogleUser({ ...candidate, email: "rÉviewer@example.invalid" }, publicConfig)).toBe(true);
  expect(isVerifiedStudioGoogleUser({ ...candidate, email: "réviewer@example.invalid" }, publicConfig)).toBe(false);
  expect(isVerifiedStudioGoogleUser(publicUser(subject, "🧭".repeat(238) + "@example.invalid"), publicConfig)).toBe(true);
  expect(isVerifiedStudioGoogleUser(publicUser(subject, "🧭".repeat(239) + "@example.invalid"), publicConfig)).toBe(false);
});

test.each([" leading@example.invalid", "trailing@example.invalid ", "inner tab\t@example.invalid"])(
  "public email matching does not trim or accept ASCII whitespace: %j",
  badEmail => expect(isVerifiedStudioGoogleUser(publicUser(subject, badEmail), publicConfig)).toBe(false),
);

test("a Google subject is case-sensitive even when the verified email is not", () => {
  const candidate = publicUser();
  const googleIdentity = candidate.identities![0]!;
  expect(isVerifiedStudioGoogleUser({
    ...candidate, identities: [{ ...googleIdentity, id: googleIdentity.id.toLowerCase() }],
  }, publicConfig)).toBe(false);
});

const unconfirmed = { ...user };
delete unconfirmed.email_confirmed_at;

test("an unconfirmed user cannot qualify", () => {
  expect(isVerifiedStudioGoogleUser(unconfirmed, config)).toBe(false);
  expect(isVerifiedStudioGoogleUser(unconfirmed, publicConfig)).toBe(false);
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
  expect(isVerifiedStudioGoogleUser({ ...user, ...override }, config)).toBe(false);
  expect(isVerifiedStudioGoogleUser({ ...user, ...override }, publicConfig)).toBe(false);
});

const claims = {
  iss: config.supabaseUrl + "/auth/v1",
  sub: userId, session_id: otherUser,
  role: "authenticated", aud: "authenticated", is_anonymous: false, aal: "aal1",
  iat: clock, exp: clock + 1800, amr: [{ method: "oauth", timestamp: clock }],
};

function inputs(options?: {
  config?: StudioGoogleAuth; claims?: Partial<typeof claims>; exchanged?: User; verified?: User; promoted?: Session;
}) {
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
  const exchanged = options?.exchanged ?? user;
  const input: Parameters<typeof promoteStudioGoogleSession>[0] = {
    config: options?.config ?? config, now: clock * 1000,
    exchanged: { user: exchanged, session: { ...supabaseSession, ...providerTokens, user: exchanged } },
    session: { client: { auth } } as unknown as Parameters<typeof promoteStudioGoogleSession>[0]["session"],
  };
  return { auth, input };
}

test("promotes only the revalidated Supabase tokens from an OAuth exchange", async () => {
  const { auth, input } = inputs();
  await expect(promoteStudioGoogleSession(input)).resolves.toBe(true);
  expect(auth.getUser).toHaveBeenCalledTimes(1);
  expect(auth.getClaims).toHaveBeenCalledTimes(1);
  expect(auth.setSession).toHaveBeenCalledTimes(1);
});

test("public enrollment also promotes only the revalidated Supabase session", async () => {
  const enrolled = publicUser();
  const { auth, input } = inputs({
    config: publicConfig, exchanged: enrolled, verified: enrolled, promoted: { ...supabaseSession, user: enrolled },
  });
  await expect(promoteStudioGoogleSession(input)).resolves.toBe(true);
  expect(auth.getUser).toHaveBeenCalledTimes(1);
  expect(auth.getClaims).toHaveBeenCalledTimes(1);
  expect(auth.setSession).toHaveBeenCalledTimes(1);
});

test("does not trust the exchange's User if authenticated getUser disagrees", async () => {
  const { auth, input } = inputs({ verified: { ...user, id: otherUser } });
  await expect(promoteStudioGoogleSession(input)).resolves.toBe(false);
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
  for (const policy of [config, publicConfig]) {
    const { auth, input } = inputs({ config: policy, claims: override });
    await expect(promoteStudioGoogleSession(input)).resolves.toBe(false);
    expect(auth.setSession).not.toHaveBeenCalled();
  }
});

test.each([
  { ...providerTokens },
  { refresh_token: "different-refresh" },
  { user: unconfirmed },
])("rejects a substituted or unsanitized final session: %j", async (override: Partial<Session>) => {
  for (const policy of [config, publicConfig]) {
    const { input } = inputs({ config: policy, promoted: { ...supabaseSession, ...override } });
    await expect(promoteStudioGoogleSession(input)).resolves.toBe(false);
  }
});
