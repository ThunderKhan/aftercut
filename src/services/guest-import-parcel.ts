import { z } from "zod";

import { accountProjectDraft, accountProjectId } from "@/services/account-projects";

// The cloud transport accepts only this reviewed draft projection. It never
// imports browser guest storage, sample languages, or generation examples.
export const guestImportSourceRevision = z.strictObject({
  projectId: accountProjectId, revision: accountProjectId,
}).readonly();

export const guestImportParcel = z.strictObject({
  schemaVersion: z.literal(1),
  source: guestImportSourceRevision,
  draft: accountProjectDraft.readonly(),
}).readonly();

export type GuestImportParcel = z.infer<typeof guestImportParcel>;
