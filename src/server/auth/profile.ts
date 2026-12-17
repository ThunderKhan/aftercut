import "server-only";

import { createHash } from "node:crypto";
import type { User } from "@supabase/supabase-js";
import { z } from "zod";
import { readBoundedJson } from "@/server/byok/json-body";
import { accountProfileName, accountProfileUpdate } from "@/services/account-profile";
import { requestOwnerDataBearer, type VerifiedVaultOwner } from "./verified-owner";
import type { PreviewAuth } from "./config";

const profileRows = z.array(z.strictObject({
  owner_id: z.uuid(),
  first_name: accountProfileName,
  last_name: accountProfileName,
  revision: z.uuid(),
})).max(1);

export const mutation = accountProfileUpdate.extend({
  expectedRevision: z.uuid().nullable(),
  session: z.string().regex(/^[a-f0-9]{64}$/u),
});

// Detect a different sign-in between the read and the save. The stamp does
// not authorize a request. Only the freshly verified AAL2 bearer does that.
export function profileStamp(owner: VerifiedVaultOwner) {
  return createHash("sha256").update(JSON.stringify([
    "aftercut-profile-v1", owner.supabaseUrl, owner.authSessionId, owner.ownerId,
  ])).digest("hex");
}

function suggestedName(input: unknown) {
  return accountProfileName.safeParse(input).data ?? "";
}

export function googleNames(user: User) {
  const metadata = user.identities?.[0]?.identity_data;
  const firstName = suggestedName(metadata?.given_name ?? user.user_metadata?.given_name);
  const lastName = suggestedName(metadata?.family_name ?? user.user_metadata?.family_name);
  if (firstName || lastName) return { firstName, lastName };
  // Supabase can return only a display name. These are editable suggestions.
  const full = suggestedName(metadata?.full_name ?? metadata?.name ?? user.user_metadata?.full_name);
  const [first, ...rest] = full.split(/\s+/u);
  return { firstName: first ?? "", lastName: rest.join(" ") };
}

export async function ownedProfile(
  auth: PreviewAuth,
  owner: VerifiedVaultOwner,
  signal: AbortSignal,
  change?: z.infer<typeof mutation>,
) {
  const bearer = requestOwnerDataBearer(owner);
  if (!bearer || auth.supabaseUrl !== owner.supabaseUrl || signal.aborted) return "unavailable";
  const method = !change ? "GET" : change.expectedRevision === null ? "POST" : "PATCH";
  const url = new URL("/rest/v1/aftercut_profiles", auth.supabaseUrl);
  url.searchParams.set("select", "owner_id,first_name,last_name,revision");
  // INSERT uses the database auth.uid() default. Never take an owner from a form.
  if (method !== "POST") url.searchParams.set("owner_id", "eq." + owner.ownerId);
  if (change?.expectedRevision) url.searchParams.set("revision", "eq." + change.expectedRevision);
  const deadline = AbortSignal.any([signal, AbortSignal.timeout(6000)]);
  try {
    const response = await fetch(url, {
      method, cache: "no-store", redirect: "error", signal: deadline,
      headers: {
        apikey: auth.key,
        Authorization: "Bearer " + bearer,
        Accept: "application/json",
        "Content-Type": "application/json",
        ...(change ? { Prefer: "handling=strict,return=representation," +
          (method === "POST" ? "missing=default" : "max-affected=1") } : {}),
      },
      ...(change ? { body: JSON.stringify({
        first_name: change.firstName, last_name: change.lastName,
        ...(change.expectedRevision ? { expected_revision: change.expectedRevision } : {}),
      }) } : {}),
    });
    if (!response.ok) {
      void response.body?.cancel().catch(() => {});
      return response.status === 409 ? "conflict" : "unavailable";
    }
    const parsed = profileRows.safeParse(await readBoundedJson(response, 8192, deadline));
    if (!parsed.success) return "unavailable";
    const row = parsed.data[0];
    if (!row) return !change ? null : method === "PATCH" ? "conflict" : "unavailable";
    if (row.owner_id !== owner.ownerId || (change && (row.revision === change.expectedRevision ||
        row.first_name !== change.firstName || row.last_name !== change.lastName))) return "unavailable";
    return { firstName: row.first_name, lastName: row.last_name, revision: row.revision };
  } catch {
    // A timed-out write might have committed. Never repeat it automatically.
    return "unavailable";
  }
}
