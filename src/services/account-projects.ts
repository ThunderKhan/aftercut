import { z } from "zod";

export const accountProjectId = z.uuid();
export const accountProjectStamp = z.string().regex(/^[a-f0-9]{32}$/u);
export const accountProjectType = z.enum(["song", "film", "music-video", "trailer"]);
export const accountProjectLanguage = z.string().trim().min(1).max(64);
export const accountProjectTopic = z.string().trim().min(1).max(160);

export const accountProjectDraft = z.strictObject({
  topic: accountProjectTopic,
  type: accountProjectType.optional(),
  language: accountProjectLanguage,
});
export type AccountProjectDraft = z.infer<typeof accountProjectDraft>;

export const accountProjectSummary = accountProjectDraft.extend({
  id: accountProjectId,
  revision: accountProjectId,
  createdAt: z.iso.datetime(),
  updatedAt: z.iso.datetime(),
});
export type AccountProjectSummary = z.infer<typeof accountProjectSummary>;

const version = { schemaVersion: z.literal(1) };
const success = { ...version, ok: z.literal(true) };
export const accountProjectList = z.strictObject({
  ...success,
  available: z.boolean(),
  importAvailable: z.boolean(),
  accountStamp: accountProjectStamp.nullable(),
  projects: z.array(accountProjectSummary).max(25),
  hasMore: z.boolean(),
}).refine(value => value.available ? value.accountStamp !== null :
  value.accountStamp === null && !value.importAvailable && !value.hasMore && value.projects.length === 0);

export const accountProjectReply = z.strictObject({
  ...success, accountStamp: accountProjectStamp, project: accountProjectSummary,
});
export const accountProjectCreate = z.strictObject({
  ...version, accountStamp: accountProjectStamp, draft: accountProjectDraft,
});
export const accountProjectUpdate = accountProjectCreate.extend({ expectedRevision: accountProjectId });

export const accountProjectError = z.strictObject({
  ...version,
  ok: z.literal(false),
  code: z.enum(["UNAVAILABLE", "UNAUTHENTICATED", "FORBIDDEN", "INVALID_REQUEST", "NOT_FOUND", "STALE", "IMPORT_CONFLICT"]),
  message: z.string().min(1).max(280),
});
