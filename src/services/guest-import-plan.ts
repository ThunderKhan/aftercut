import { z } from "zod";

import { guestProject, type GuestProject } from "@/services/guest-project";
import { guestImportParcel, guestImportSourceRevision as sourceRevision, type GuestImportParcel } from "@/services/guest-import-parcel";

export { guestImportParcel } from "@/services/guest-import-parcel";

const id = z.uuid();
type Omitted = "release-context" | "private-text" | "artwork" | "source-references" | "preferences";

export type GuestImportPreview = Readonly<{
  parcel: GuestImportParcel;
  localOwnerId: string;
  omitted: readonly Omitted[];
}>;

function readOwnedGuest(snapshot: unknown, trustedLocalOwner: unknown): GuestProject | null {
  const owner = id.safeParse(trustedLocalOwner);
  const draft = guestProject.safeParse(snapshot);
  return owner.success && draft.success && draft.data.owner.id === owner.data ? draft.data : null;
}

// Supply a snapshot and owner from the same owning browser store, not an import form.
// The returned projection is for review only. No cloud ID or approval is copied.
export function previewGuestImport(snapshot: unknown, trustedLocalOwner: unknown):
  { state: "review"; preview: GuestImportPreview } | { state: "unavailable" | "unsupported-draft" } {
  const draft = readOwnedGuest(snapshot, trustedLocalOwner);
  if (!draft) return { state: "unavailable" };
  const parcel = guestImportParcel.safeParse({
    schemaVersion: 1,
    source: { projectId: draft.id, revision: draft.revision },
    draft: { topic: draft.topic, type: draft.type, language: draft.language },
  });
  if (!parcel.success) return { state: "unsupported-draft" };

  const omitted: Omitted[] = [];
  if (draft.releaseContext || draft.brief || draft.credits?.length || draft.links?.length || draft.protectedFacts?.length) {
    omitted.push("release-context");
  }
  if (draft.textSources?.length) omitted.push("private-text");
  if (draft.artwork) omitted.push("artwork");
  if (draft.sourceIds?.length) omitted.push("source-references");
  if (draft.preferences) omitted.push("preferences");
  return { state: "review", preview: Object.freeze({
    parcel: parcel.data, localOwnerId: draft.owner.id, omitted: Object.freeze(omitted),
  }) };
}

// Account verification and the explicit review click belong to the caller.
// These UUIDs are signals from trusted boundaries, not authentication by themselves.
const confirmation = z.strictObject({
  accountId: id,
  source: sourceRevision,
  action: z.literal("copy-draft"),
});
const verifiedAccount = z.strictObject({ id, isAnonymous: z.literal(false) });

export type ConfirmedGuestImport = Readonly<{
  // Only the parcel is eligible to send after cloud writes are authorized.
  parcel: GuestImportParcel;
  expectedAccountId: string;
  localOwnerId: string;
}>;

function equalSource(a: GuestImportParcel["source"], b: GuestImportParcel["source"]) {
  return a.projectId === b.projectId && a.revision === b.revision;
}

/** Compare two projections read through the same owning browser store. */
export function sameGuestImportReview(reviewed: GuestImportPreview, current: GuestImportPreview): boolean {
  const a = reviewed.parcel;
  const b = current.parcel;
  return reviewed.localOwnerId === current.localOwnerId &&
    equalSource(a.source, b.source) && a.draft.topic === b.draft.topic &&
    a.draft.type === b.draft.type && a.draft.language === b.draft.language &&
    reviewed.omitted.join(",") === current.omitted.join(",");
}

export function confirmGuestImport(input: {
  reviewed: GuestImportPreview;
  consent: unknown;
  currentSnapshot: unknown;
  trustedLocalOwner: unknown;
  verifiedDestination: unknown;
}): { state: "ready"; request: ConfirmedGuestImport } |
    { state: "consent-required" | "account-changed" | "source-changed" } {
  const approved = confirmation.safeParse(input.consent);
  if (!approved.success || !equalSource(approved.data.source, input.reviewed.parcel.source)) {
    return { state: "consent-required" };
  }
  const account = verifiedAccount.safeParse(input.verifiedDestination);
  if (!account.success || account.data.id !== approved.data.accountId) return { state: "account-changed" };
  const current = previewGuestImport(input.currentSnapshot, input.trustedLocalOwner);
  if (current.state !== "review" || !sameGuestImportReview(input.reviewed, current.preview)) return { state: "source-changed" };

  // Use the regenerated current projection; never dispatch unreviewed input.
  return { state: "ready", request: Object.freeze({
    parcel: current.preview.parcel, expectedAccountId: account.data.id, localOwnerId: current.preview.localOwnerId,
  }) };
}

const importReceipt = z.strictObject({
  schemaVersion: z.literal(1),
  accountId: id,
  source: sourceRevision,
  cloudProjectId: id,
  cloudRevision: id,
  disposition: z.enum(["created", "existing"]),
});

// Only use a receipt obtained through the authorized server/account transport.
// Nothing in this function writes guest state, deletes originals, or retries a request.
export function reconcileGuestImport(input: {
  request: ConfirmedGuestImport;
  receipt: unknown;
  verifiedDestination: unknown;
  currentSnapshot: unknown;
  trustedLocalOwner: unknown;
}): { state: "confirmed"; cloudProjectId: string; cloudRevision: string; local: "same-revision" | "changed-or-unavailable" } |
    { state: "account-changed" | "unconfirmed" | "different-copy-exists" } {
  const account = verifiedAccount.safeParse(input.verifiedDestination);
  const expected = input.request;
  if (!account.success || account.data.id !== expected.expectedAccountId) return { state: "account-changed" };
  const received = importReceipt.safeParse(input.receipt);
  if (!received.success || received.data.accountId !== account.data.id ||
      received.data.source.projectId !== expected.parcel.source.projectId) return { state: "unconfirmed" };
  const { source, cloudProjectId, cloudRevision, disposition } = received.data;
  if (source.revision !== expected.parcel.source.revision) {
    return { state: disposition === "existing" ? "different-copy-exists" : "unconfirmed" };
  }

  const local = readOwnedGuest(input.currentSnapshot, input.trustedLocalOwner);
  const sameLocal = local?.owner.id === expected.localOwnerId &&
    local.id === source.projectId && local.revision === source.revision;
  return { state: "confirmed", cloudProjectId, cloudRevision, local: sameLocal ? "same-revision" : "changed-or-unavailable" };
}
