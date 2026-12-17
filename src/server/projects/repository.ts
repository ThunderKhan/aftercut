import "server-only";

import { createHash } from "node:crypto";
import { z } from "zod";

import type { PreviewAuth } from "@/server/auth/config";
import { requestOwnerDataBearer, type VerifiedVaultOwner } from "@/server/auth/verified-owner";
import { readBoundedJson } from "@/server/byok/json-body";
import {
  accountProjectId, accountProjectLanguage, accountProjectTopic, accountProjectType, type AccountProjectDraft,
  type AccountProjectSummary,
} from "@/services/account-projects";
import type { guestImportParcel } from "@/services/guest-import-plan";

type Context = Readonly<{ owner: VerifiedVaultOwner; config: PreviewAuth; signal: AbortSignal }>;
type StoreResult<T> = { state: "ok"; value: T } | { state: "unavailable" | "not-found" | "stale" | "different-copy" };
const path = "/rest/v1/aftercut_projects";
const select = "schema_version,id,owner_id,revision,topic,release_type,language,created_at,updated_at";
const importSelect = select + ",guest_source_id,guest_source_revision,guest_payload_digest";
const pageLimit = 25;

const row = z.strictObject({
  schema_version: z.literal(1),
  id: accountProjectId,
  owner_id: accountProjectId,
  revision: accountProjectId,
  topic: accountProjectTopic,
  release_type: accountProjectType.nullable(),
  language: accountProjectLanguage,
  created_at: z.iso.datetime({ offset: true }),
  updated_at: z.iso.datetime({ offset: true }),
});

const importRow = row.extend({
  guest_source_id: accountProjectId,
  guest_source_revision: accountProjectId,
  guest_payload_digest: z.string().regex(/^[a-f0-9]{64}$/u),
});

function apiProject(value: z.infer<typeof row>): AccountProjectSummary {
  return {
    id: value.id,
    revision: value.revision,
    topic: value.topic,
    ...(value.release_type === null ? {} : { type: value.release_type }),
    language: value.language,
    createdAt: new Date(value.created_at).toISOString(),
    updatedAt: new Date(value.updated_at).toISOString(),
  };
}

function projectBody(draft: AccountProjectDraft) {
  return { topic: draft.topic, release_type: draft.type ?? null, language: draft.language };
}

async function requestRows(
  context: Context,
  method: "GET" | "POST" | "PATCH",
  projection: string,
  filter: Readonly<{ id?: string; revision?: string; source?: string; list?: boolean; probe?: boolean; importOnce?: boolean }>,
  payload?: Record<string, string | null>,
): Promise<{ state: "ok"; rows: unknown } | { state: "conflict" | "unavailable" }> {
  const { owner, config, signal } = context;
  const bearer = requestOwnerDataBearer(owner);
  if (!bearer || owner.supabaseUrl !== config.supabaseUrl || signal.aborted) return { state: "unavailable" };
  const url = new URL(path, config.supabaseUrl);
  url.searchParams.set("select", projection);
  if (method === "POST" && filter.importOnce) {
    url.searchParams.set("on_conflict", "owner_id,guest_source_id");
  }

  if (method !== "POST") {
    url.searchParams.set("owner_id", "eq." + owner.ownerId);
    if (filter.id) url.searchParams.set("id", "eq." + filter.id);
    if (filter.revision) url.searchParams.set("revision", "eq." + filter.revision);
    if (filter.source) url.searchParams.set("guest_source_id", "eq." + filter.source);
    if (filter.list) {
      url.searchParams.set("order", "updated_at.desc,id.asc");
      url.searchParams.set("limit", String(pageLimit + 1));
    }
    if (filter.probe) url.searchParams.set("limit", "0");
  }

  const deadline = AbortSignal.any([signal, AbortSignal.timeout(6_000)]);
  try {
    const response = await fetch(url, {
      method, cache: "no-store", redirect: "error", signal: deadline,
      headers: {
        apikey: config.key,
        Authorization: "Bearer " + bearer,
        Accept: "application/json",
        "Content-Type": "application/json",
        ...(method === "POST" ? { Prefer: "handling=strict, return=representation, missing=default" +
          (filter.importOnce ? ", resolution=ignore-duplicates" : "") } :
          method === "PATCH" ? { Prefer: "handling=strict, return=representation, max-affected=1" } : {}),
      },
      ...(payload ? { body: JSON.stringify(payload) } : {}),
    });
    if (!response.ok) {
      void response.body?.cancel().catch(() => {});
      return { state: response.status === 409 ? "conflict" : "unavailable" };
    }
    const rows = await readBoundedJson(response, 32_768, deadline);
    return rows === null ? { state: "unavailable" } : { state: "ok", rows };
  } catch {
    // A timed-out write can commit. Never retry it here or show upstream details.
    return { state: "unavailable" };
  }
}

async function projectChange(
  context: Context, method: "GET" | "POST" | "PATCH",
  filter: { id?: string; revision?: string }, payload?: Record<string, string | null>,
): Promise<StoreResult<AccountProjectSummary>> {
  const result = await requestRows(context, method, select, filter, payload);
  if (result.state !== "ok") return { state: method === "PATCH" && result.state === "conflict" ? "stale" : "unavailable" };
  const parsed = z.array(row).max(1).safeParse(result.rows);
  if (!parsed.success) return { state: "unavailable" };
  const found = parsed.data[0];
  if (!found) return { state: method === "PATCH" ? "stale" : method === "GET" ? "not-found" : "unavailable" };
  if (found.owner_id !== context.owner.ownerId || (filter.id && found.id !== filter.id) ||
      (method === "PATCH" && found.revision === filter.revision)) return { state: "unavailable" };
  return { state: "ok", value: apiProject(found) };
}

export async function listOwnedProjects(context: Context): Promise<StoreResult<{ projects: AccountProjectSummary[]; hasMore: boolean }>> {
  const result = await requestRows(context, "GET", select, { list: true });
  if (result.state !== "ok") return { state: "unavailable" };
  const parsed = z.array(row).max(pageLimit + 1).safeParse(result.rows);
  if (!parsed.success || parsed.data.some(item => item.owner_id !== context.owner.ownerId) ||
      new Set(parsed.data.map(item => item.id)).size !== parsed.data.length) return { state: "unavailable" };
  return { state: "ok", value: {
    projects: parsed.data.slice(0, pageLimit).map(apiProject),
    hasMore: parsed.data.length > pageLimit,
  } };
}

export function readOwnedProject(context: Context, id: string) {
  return projectChange(context, "GET", { id });
}

export function createOwnedProject(context: Context, draft: AccountProjectDraft) {
  return projectChange(context, "POST", {}, projectBody(draft));
}

export function updateOwnedProject(context: Context, id: string, expectedRevision: string, draft: AccountProjectDraft) {
  return projectChange(context, "PATCH", { id, revision: expectedRevision },
    { ...projectBody(draft), expected_revision: expectedRevision });
}

export async function checkOwnedImportSchema(context: Context) {
  const tested = await requestRows(context, "GET", importSelect, { probe: true });
  return tested.state === "ok" && Array.isArray(tested.rows) && tested.rows.length === 0;
}

type Parcel = z.infer<typeof guestImportParcel>;
type Receipt = Readonly<{
  schemaVersion: 1;
  accountId: string;
  source: Parcel["source"];
  cloudProjectId: string;
  cloudRevision: string;
  disposition: "created" | "existing";
}>;

export async function importOwnedDraft(context: Context, parcel: Parcel): Promise<StoreResult<Receipt>> {
  const { source, draft } = parcel;
  const digest = createHash("sha256").update(JSON.stringify([
    "aftercut-guest-copy-v1", source.projectId, source.revision, draft.topic, draft.type ?? null, draft.language,
  ])).digest("hex");

  // Require the exact unique mapping on the write itself. Without that
  // constraint the request fails rather than creating a duplicate cloud copy.
  const inserted = await requestRows(context, "POST", importSelect, { importOnce: true }, {
    ...projectBody(draft), guest_source_id: source.projectId, guest_source_revision: source.revision,
    guest_payload_digest: digest,
  });
  if (inserted.state !== "ok") return { state: "unavailable" };
  const rows = z.array(importRow).max(1).safeParse(inserted.rows);
  if (!rows.success) return { state: "unavailable" };
  let found = rows.data[0];
  const existing = !found;
  if (existing) {
    const result = await requestRows(context, "GET", importSelect, { source: source.projectId });
    if (result.state !== "ok") return { state: "unavailable" };
    const parsed = z.array(importRow).length(1).safeParse(result.rows);
    if (!parsed.success) return { state: "unavailable" };
    found = parsed.data[0];
  }
  if (!found || found.owner_id !== context.owner.ownerId || found.guest_source_id !== source.projectId) return { state: "unavailable" };
  if (found.guest_source_revision !== source.revision || found.guest_payload_digest !== digest) {
    return { state: existing ? "different-copy" : "unavailable" };
  }
  return { state: "ok", value: {
    schemaVersion: 1, accountId: context.owner.ownerId, source,
    cloudProjectId: found.id, cloudRevision: found.revision,
    disposition: existing ? "existing" : "created",
  } };
}
