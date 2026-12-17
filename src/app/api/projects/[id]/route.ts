import type { NextRequest } from "next/server";

import { readBoundedJson } from "@/server/byok/json-body";
import { getProjectAccess, projectFailure, projectReply, projectSessionStamp, sameProjectSession } from "@/server/projects/access";
import { readOwnedProject, updateOwnedProject } from "@/server/projects/repository";
import { accountProjectId, accountProjectUpdate } from "@/services/account-projects";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";
type RouteContext = { params: Promise<{ id: string }> };

export async function GET(request: NextRequest, route: RouteContext) {
  const access = await getProjectAccess(request);
  if (access.state === "closed") return projectFailure("UNAVAILABLE");
  if (access.state === "forbidden") return projectFailure("FORBIDDEN");
  if (access.state === "unauthenticated") return projectFailure("UNAUTHENTICATED");
  const id = accountProjectId.safeParse((await route.params).id);
  if (!id.success) return access.owner.apply(projectFailure("NOT_FOUND"));

  const result = await readOwnedProject({ owner: access.owner, config: access.config, signal: request.signal }, id.data);
  return access.owner.apply(result.state === "ok" ? projectReply({
    schemaVersion: 1, ok: true, accountStamp: projectSessionStamp(access.owner), project: result.value,
  }) : projectFailure(result.state === "not-found" ? "NOT_FOUND" : "UNAVAILABLE"));
}

export async function PATCH(request: NextRequest, route: RouteContext) {
  const access = await getProjectAccess(request);
  if (access.state === "closed") return projectFailure("UNAVAILABLE");
  if (access.state === "forbidden") return projectFailure("FORBIDDEN");
  if (access.state === "unauthenticated") return projectFailure("UNAUTHENTICATED");
  const id = accountProjectId.safeParse((await route.params).id);
  const input = accountProjectUpdate.safeParse(await readBoundedJson(
    request, 2_048, AbortSignal.any([request.signal, AbortSignal.timeout(4_000)]),
  ));
  if (!id.success || !input.success) return access.owner.apply(projectFailure("INVALID_REQUEST"));
  if (!sameProjectSession(access.owner, input.data.accountStamp)) return access.owner.apply(projectFailure("STALE"));

  const result = await updateOwnedProject({ owner: access.owner, config: access.config, signal: request.signal },
    id.data, input.data.expectedRevision, input.data.draft);
  return access.owner.apply(result.state === "ok" ? projectReply({
    schemaVersion: 1, ok: true, accountStamp: projectSessionStamp(access.owner), project: result.value,
  }) : projectFailure(result.state === "stale" ? "STALE" : "UNAVAILABLE"));
}
