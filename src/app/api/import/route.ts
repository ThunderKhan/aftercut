import type { NextRequest } from "next/server";

import { readBoundedJson } from "@/server/byok/json-body";
import { getProjectAccess, projectFailure, projectReply, projectSessionStamp, sameProjectSession } from "@/server/projects/access";
import { checkOwnedImportSchema, importOwnedDraft } from "@/server/projects/repository";
import { guestImportRequest } from "@/services/guest-import-transport";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const closed = () => projectReply({ schemaVersion: 1, ok: true, available: false, accountStamp: null });
const enabled = () => process.env.AFTERCUT_GUEST_IMPORT_PREVIEW === "reviewed-copy-v1";

export async function GET(incoming: NextRequest) {
  if (!enabled()) return closed();
  const access = await getProjectAccess(incoming);
  if (access.state === "closed") return closed();
  if (access.state === "forbidden") return projectFailure("FORBIDDEN");
  if (access.state === "unauthenticated") return projectFailure("UNAUTHENTICATED");
  if (!access.importAvailable || !await checkOwnedImportSchema({
    owner: access.owner, config: access.config, signal: incoming.signal,
  })) return access.owner.apply(closed());

  // Only an opaque owner/session precondition. No project rows, identity fields or credentials.
  return access.owner.apply(projectReply({
    schemaVersion: 1, ok: true, available: true, accountStamp: projectSessionStamp(access.owner),
  }));
}

export async function POST(incoming: NextRequest) {
  if (!enabled()) return projectFailure("UNAVAILABLE");
  const access = await getProjectAccess(incoming);
  if (access.state === "closed") return projectFailure("UNAVAILABLE");
  if (access.state === "forbidden") return projectFailure("FORBIDDEN");
  if (access.state === "unauthenticated") return projectFailure("UNAUTHENTICATED");
  if (!access.importAvailable) return access.owner.apply(projectFailure("UNAVAILABLE"));

  const input = guestImportRequest.safeParse(await readBoundedJson(
    incoming, 2_048, AbortSignal.any([incoming.signal, AbortSignal.timeout(4_000)]),
  ));
  if (!input.success) return access.owner.apply(projectFailure("INVALID_REQUEST"));
  if (!sameProjectSession(access.owner, input.data.accountStamp)) return access.owner.apply(projectFailure("STALE"));

  const result = await importOwnedDraft({ owner: access.owner, config: access.config, signal: incoming.signal }, input.data.parcel);
  if (result.state !== "ok") return access.owner.apply(
    projectFailure(result.state === "different-copy" ? "IMPORT_CONFLICT" : "UNAVAILABLE"),
  );

  const { schemaVersion, source, cloudProjectId, cloudRevision, disposition } = result.value;
  return access.owner.apply(projectReply({
    schemaVersion: 1, ok: true, accountStamp: projectSessionStamp(access.owner),
    receipt: { schemaVersion, source, cloudProjectId, cloudRevision, disposition },
  }, disposition === "created" ? 201 : 200));
}
