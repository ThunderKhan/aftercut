import type { NextRequest } from "next/server";
import { z } from "zod";

import { readBoundedJson } from "@/server/byok/json-body";
import { getProjectAccess, projectFailure, projectReply, projectSessionStamp, sameProjectSession } from "@/server/projects/access";
import { importOwnedDraft } from "@/server/projects/repository";
import { accountProjectStamp } from "@/services/account-projects";
import { guestImportParcel } from "@/services/guest-import-parcel";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const request = z.strictObject({
  schemaVersion: z.literal(1),
  action: z.literal("copy-reviewed-draft"),
  accountStamp: accountProjectStamp,
  parcel: guestImportParcel,
});

export async function POST(incoming: NextRequest) {
  const access = await getProjectAccess(incoming);
  if (access.state === "closed") return projectFailure("UNAVAILABLE");
  if (access.state === "forbidden") return projectFailure("FORBIDDEN");
  if (access.state === "unauthenticated") return projectFailure("UNAUTHENTICATED");
  if (!access.importAvailable) return access.owner.apply(projectFailure("UNAVAILABLE"));

  const input = request.safeParse(await readBoundedJson(
    incoming, 2_048, AbortSignal.any([incoming.signal, AbortSignal.timeout(4_000)]),
  ));
  if (!input.success) return access.owner.apply(projectFailure("INVALID_REQUEST"));
  if (!sameProjectSession(access.owner, input.data.accountStamp)) return access.owner.apply(projectFailure("STALE"));

  const result = await importOwnedDraft({ owner: access.owner, config: access.config, signal: incoming.signal }, input.data.parcel);
  return access.owner.apply(result.state === "ok" ? projectReply({
    schemaVersion: 1, ok: true, accountStamp: projectSessionStamp(access.owner), receipt: result.value,
  }, result.value.disposition === "created" ? 201 : 200) :
    projectFailure(result.state === "different-copy" ? "IMPORT_CONFLICT" : "UNAVAILABLE"));
}
