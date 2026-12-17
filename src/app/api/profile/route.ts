import { type NextRequest, NextResponse } from "next/server";

import { getSignupConfig, approvedGoogleUser } from "@/server/auth/google-signup";
import { authUnavailable } from "@/server/auth/http";
import { getLocalMfaConfig, mfaDirectoryReady } from "@/server/auth/mfa-local";
import { googleNames, mutation, ownedProfile, profileStamp } from "@/server/auth/profile";
import { requestOwnerDataBearer, sameOwnerOrigin, verifyPermanentOwner } from "@/server/auth/verified-owner";
import { readBoundedJson } from "@/server/byok/json-body";

function reply(status: number, body: unknown = null) {
  return NextResponse.json(body, { status, headers: {
    "Cache-Control": "private, no-store, max-age=0",
    "Referrer-Policy": "no-referrer",
    "X-Content-Type-Options": "nosniff",
    "X-Robots-Tag": "noindex, nofollow",
  } });
}

async function profile(request: NextRequest) {
  const config = getSignupConfig();
  const mfa = getLocalMfaConfig();
  if (!config || !mfa || config.ownerId !== mfa.ownerId || !sameOwnerOrigin(request, config.auth) ||
      !await mfaDirectoryReady()) return authUnavailable();

  const change = request.method === "POST" ? mutation.safeParse(await readBoundedJson(
    request, 4096, AbortSignal.any([request.signal, AbortSignal.timeout(3000)]),
  )) : undefined;
  if (change && !change.success) return reply(400);
  let suggestions = { firstName: "", lastName: "" };
  const owner = await verifyPermanentOwner(request, config.auth, mfa.ownerId, user => {
    if (!approvedGoogleUser(user, config)) return false;
    suggestions = googleNames(user);
    return true;
  });
  if (!owner || !requestOwnerDataBearer(owner)) return reply(401);
  const session = profileStamp(owner);
  if (change && session !== change.data.session) return owner.apply(reply(409));
  const result = await ownedProfile(config.auth, owner, request.signal, change?.data);
  if (result === "conflict") return owner.apply(reply(409));
  if (result === "unavailable") return owner.apply(reply(503));
  return owner.apply(reply(200, { session, ...(result ?? { ...suggestions, revision: null }) }));
}

export { profile as GET, profile as POST };
