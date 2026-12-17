import type { NextRequest } from "next/server";

import { readBoundedJson } from "@/server/byok/json-body";
import { getProjectAccess, projectFailure, projectReply, projectSessionStamp, sameProjectSession } from "@/server/projects/access";
import { checkOwnedImportSchema, createOwnedProject, listOwnedProjects } from "@/server/projects/repository";
import { accountProjectCreate } from "@/services/account-projects";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function GET(request: NextRequest) {
  const access = await getProjectAccess(request);
  if (access.state === "closed") return projectReply({
    schemaVersion: 1, ok: true, available: false, importAvailable: false,
    accountStamp: null, projects: [], hasMore: false,
  });
  if (access.state === "forbidden") return projectFailure("FORBIDDEN");
  if (access.state === "unauthenticated") return projectFailure("UNAUTHENTICATED");
  const scope = { owner: access.owner, config: access.config, signal: request.signal };
  const result = await listOwnedProjects(scope);
  if (result.state !== "ok") return access.owner.apply(projectFailure("UNAVAILABLE"));
  const importAvailable = access.importAvailable && await checkOwnedImportSchema(scope);
  return access.owner.apply(projectReply({
    schemaVersion: 1, ok: true, available: true, importAvailable,
    accountStamp: projectSessionStamp(access.owner), ...result.value,
  }));
}

export async function POST(request: NextRequest) {
  const access = await getProjectAccess(request);
  if (access.state === "closed") return projectFailure("UNAVAILABLE");
  if (access.state === "forbidden") return projectFailure("FORBIDDEN");
  if (access.state === "unauthenticated") return projectFailure("UNAUTHENTICATED");
  const input = accountProjectCreate.safeParse(await readBoundedJson(
    request, 2_048, AbortSignal.any([request.signal, AbortSignal.timeout(4_000)]),
  ));
  if (!input.success) return access.owner.apply(projectFailure("INVALID_REQUEST"));
  if (!sameProjectSession(access.owner, input.data.accountStamp)) return access.owner.apply(projectFailure("STALE"));

  const result = await createOwnedProject({ owner: access.owner, config: access.config, signal: request.signal }, input.data.draft);
  return access.owner.apply(result.state === "ok" ? projectReply({
    schemaVersion: 1, ok: true, accountStamp: projectSessionStamp(access.owner), project: result.value,
  }, 201) : projectFailure("UNAVAILABLE"));
}
