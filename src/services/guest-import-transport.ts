import { z } from "zod";

import { accountProjectId, accountProjectStamp } from "@/services/account-projects";
import { guestImportParcel, guestImportSourceRevision } from "@/services/guest-import-parcel";

const success = { schemaVersion: z.literal(1), ok: z.literal(true) };

export const guestImportReadiness = z.discriminatedUnion("available", [
  z.strictObject({ ...success, available: z.literal(false), accountStamp: z.null() }),
  z.strictObject({ ...success, available: z.literal(true), accountStamp: accountProjectStamp }),
]);

export const guestImportRequest = z.strictObject({
  schemaVersion: z.literal(1),
  action: z.literal("copy-reviewed-draft"),
  accountStamp: accountProjectStamp,
  parcel: guestImportParcel,
});

const guestImportTransportReceipt = z.strictObject({
  schemaVersion: z.literal(1),
  source: guestImportSourceRevision,
  cloudProjectId: accountProjectId,
  cloudRevision: accountProjectId,
  disposition: z.enum(["created", "existing"]),
});

export type GuestImportTransportReceipt = z.infer<typeof guestImportTransportReceipt>;

export const guestImportReply = z.strictObject({
  ...success,
  accountStamp: accountProjectStamp,
  receipt: guestImportTransportReceipt,
});
