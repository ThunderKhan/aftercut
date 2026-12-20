import "server-only";

import { createHash } from "node:crypto";
import type { User } from "@supabase/supabase-js";

import { accountProfileName } from "@/services/account-profile";
import { studioAvatarUrl } from "@/services/studio-account";

const validName = (value: unknown) => accountProfileName.safeParse(value).data;

function verifiedGoogleDetails(user: User) {
  // This is a presentation helper called only after isVerifiedStudioUser.
  const details = user.identities?.find(identity => identity.provider === "google" &&
    identity.user_id === user.id && identity.identity_data?.sub === identity.id &&
    identity.identity_data?.email_verified === true)?.identity_data;
  if (user.identities?.some(identity => identity.provider === "email")) {
    // A linked external Google address is not proof that Google owns this
    // mailbox. Follow the same authority rule as the OAuth promotion.
    const domain = user.email?.split("@").at(-1)?.toLowerCase();
    if (domain !== "gmail.com" && (!domain || details?.custom_claims?.hd !== domain)) return undefined;
  }
  return details;
}

function studioProfileNames(user: User) {
  const google = verifiedGoogleDetails(user);
  const metadata = user.user_metadata;
  return {
    firstName: validName(metadata?.aftercut_first_name) ?? validName(google?.given_name) ?? validName(metadata?.given_name) ?? "",
    lastName: validName(metadata?.aftercut_last_name) ?? validName(google?.family_name) ?? validName(metadata?.family_name) ?? "",
  };
}

export function studioAccountPresentation(user: User) {
  const google = verifiedGoogleDetails(user);
  const { firstName, lastName } = studioProfileNames(user);
  const name = [firstName, lastName].filter(Boolean).join(" ") || null;
  return {
    name,
    avatarUrl: studioAvatarUrl.safeParse(google?.picture).data ?? studioAvatarUrl.safeParse(google?.avatar_url).data ?? null,
  };
}

export function studioAccountDetails(user: User, revealEmail = false) {
  const email = user.email ?? "";
  const { name, avatarUrl } = studioAccountPresentation(user);
  const { firstName, lastName } = studioProfileNames(user);
  const revision = createHash("sha256").update(JSON.stringify([
    "aftercut-profile-name-v1", user.id, user.updated_at, firstName, lastName,
  ])).digest("hex");
  return { name, firstName, lastName, avatarUrl, emailPreview: "••••••@••••••", revision, ...(revealEmail ? { email } : {}) };
}

export function studioNameUpdate(firstName: string, lastName: string) {
  return { data: { aftercut_first_name: firstName, aftercut_last_name: lastName } };
}
