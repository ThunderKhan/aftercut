import type { NextRequest } from "next/server";

import { getStudioGoogleAuth } from "@/server/auth/config";
import { authJson, authNoStore } from "@/server/auth/http";
import { isVerifiedStudioUser } from "@/server/auth/restricted-google";
import { createRestrictedSession, hasRestrictedSessionCookie } from "@/server/auth/session";
import { studioAccountDetails, studioNameUpdate } from "@/server/auth/studio-account";
import { sameOwnerOrigin } from "@/server/auth/verified-owner";
import { readBoundedJson } from "@/server/byok/json-body";
import { studioAccountUpdate } from "@/services/studio-account";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

function failure(status: number) {
  return authJson({ unavailable: true }, status);
}

async function account(request: NextRequest) {
  const config = getStudioGoogleAuth();
  if (!config || !sameOwnerOrigin(request, config)) return failure(404);
  if (!hasRestrictedSessionCookie(request)) return failure(401);

  const change = request.method === "PATCH" ? studioAccountUpdate.safeParse(await readBoundedJson(
    request, 1024, AbortSignal.any([request.signal, AbortSignal.timeout(3_000)]),
  )) : null;
  if (change && !change.success) return failure(400);

  try {
    const session = createRestrictedSession(request, config);
    const before = await session.client.auth.getUser();
    const current = before.data.user;
    if (before.error || !current || !isVerifiedStudioUser(current, config)) return failure(401);
    let account = studioAccountDetails(current,
      !change && request.headers.get("x-aftercut-reveal-email") === "1");
    if (change) {
      if (change.data.revision !== account.revision || request.signal.aborted) return failure(409);
      // These are the only writable fields; the browser cannot supply Auth ids,
      // email, provider identities, roles, credentials or other metadata.
      const updated = await session.client.auth.updateUser(studioNameUpdate(change.data.firstName, change.data.lastName));
      const user = updated.data.user;
      if (updated.error || !user || user.id !== current.id || !isVerifiedStudioUser(user, config) ||
          user.user_metadata?.aftercut_first_name !== change.data.firstName ||
          user.user_metadata?.aftercut_last_name !== change.data.lastName || request.signal.aborted) return failure(503);
      account = studioAccountDetails(user);
    }
    const response = session.apply(authJson(account), true);
    response.headers.set("Cache-Control", authNoStore);
    return response;
  } catch {
    // A timed-out write might have committed. The UI can refresh; never retry a mutation.
    return failure(503);
  }
}

export { account as GET, account as PATCH };
