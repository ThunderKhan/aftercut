import {
  accountProjectCreate, accountProjectError, accountProjectId, accountProjectList, accountProjectReply, accountProjectUpdate,
  type AccountProjectDraft, type AccountProjectSummary,
} from "@/services/account-projects";

export type ProjectFault = "sign-in" | "restricted" | "missing" | "stale" | "invalid" | "unavailable" | "different-account";
export type ProjectList =
  | { state: "closed" | ProjectFault }
  | { state: "ready"; stamp: string; projects: AccountProjectSummary[]; hasMore: boolean };
type ProjectResult = { state: ProjectFault } | { state: "saved"; project: AccountProjectSummary };

const api = "/api/projects";

function fault(status: number, body: unknown): ProjectFault {
  const parsed = accountProjectError.safeParse(body);
  if (!parsed.success) return "unavailable";
  switch (status) {
    case 400: return parsed.data.code === "INVALID_REQUEST" ? "invalid" : "unavailable";
    case 401: return parsed.data.code === "UNAUTHENTICATED" ? "sign-in" : "unavailable";
    case 403: return parsed.data.code === "FORBIDDEN" ? "restricted" : "unavailable";
    case 404: return parsed.data.code === "NOT_FOUND" ? "missing" : "unavailable";
    case 409: return parsed.data.code === "STALE" ? "stale" : "unavailable";
    default: return "unavailable";
  }
}

async function request(path: string, signal: AbortSignal, change?: { method: "POST" | "PATCH"; body: string }) {
  try {
    const response = await fetch(path, {
      method: change?.method ?? "GET", signal, mode: "same-origin", credentials: "same-origin",
      cache: "no-store", redirect: "error", referrerPolicy: "strict-origin",
      ...(change ? { headers: { "Content-Type": "application/json" }, body: change.body } : {}),
    });
    const body: unknown = await response.json();
    return { status: response.status, body };
  } catch {
    return null; // A write without a valid response may already have committed.
  }
}

export async function listAccountProjects(signal: AbortSignal): Promise<ProjectList> {
  const result = await request(api, signal);
  if (!result) return { state: "unavailable" };
  if (result.status !== 200) return { state: fault(result.status, result.body) };
  const parsed = accountProjectList.safeParse(result.body);
  if (!parsed.success) return { state: "unavailable" };
  if (!parsed.data.available) return { state: "closed" };
  const { accountStamp, projects, hasMore } = parsed.data;
  if (!accountStamp || new Set(projects.map(item => item.id)).size !== projects.length) return { state: "unavailable" };
  return { state: "ready", stamp: accountStamp, projects, hasMore };
}

function readReply(result: Awaited<ReturnType<typeof request>>, status: number, stamp: string, id?: string): ProjectResult {
  if (!result) return { state: "unavailable" };
  if (result.status !== status) return { state: fault(result.status, result.body) };
  const parsed = accountProjectReply.safeParse(result.body);
  if (!parsed.success || (id && parsed.data.project.id !== id)) return { state: "unavailable" };
  if (parsed.data.accountStamp !== stamp) return { state: "different-account" };
  return { state: "saved", project: parsed.data.project };
}

export async function openAccountProject(id: string, stamp: string, signal: AbortSignal): Promise<ProjectResult> {
  if (!accountProjectId.safeParse(id).success) return { state: "missing" };
  const result = await request(api + "/" + id, signal);
  return readReply(result, 200, stamp, id);
}

export function sameDetails(first: AccountProjectDraft, second: AccountProjectDraft) {
  return first.topic === second.topic && first.type === second.type && first.language === second.language;
}

// The GET snapshot's account and revision are preconditions, not authority.
// An ambiguous response never triggers a replay from this client.
export async function saveAccountProject(
  draft: AccountProjectDraft, stamp: string, current: AccountProjectSummary | null, signal: AbortSignal,
): Promise<ProjectResult> {
  const raw = { schemaVersion: 1, accountStamp: stamp, draft };
  const parsed = current
    ? accountProjectUpdate.safeParse({ ...raw, expectedRevision: current.revision })
    : accountProjectCreate.safeParse(raw);
  if (!parsed.success || (current && !accountProjectId.safeParse(current.id).success)) return { state: "invalid" };
  const result = await request(current ? api + "/" + current.id : api, signal, {
    method: current ? "PATCH" : "POST",
    body: JSON.stringify(parsed.data),
  });
  const reply = readReply(result, current ? 200 : 201, stamp, current?.id);
  if (reply.state !== "saved") return reply;
  if (!sameDetails(reply.project, parsed.data.draft) ||
      (current && (reply.project.revision === current.revision || reply.project.createdAt !== current.createdAt))) {
    return { state: "unavailable" };
  }
  return reply;
}
