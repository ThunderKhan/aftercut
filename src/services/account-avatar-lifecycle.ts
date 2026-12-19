import { z } from "zod";

// A future decoder must enforce the input pixel limit and strip metadata;
// these constants and the envelope only bound the proposed contract.
export const accountAvatarLimits = {
  inputBytes: 2 * 1024 * 1024,
  inputPixels: 4_000_000,
  normalizedEdge: 256,
  normalizedBytes: 300 * 1024,
} as const;

export const avatarRasterInput = z.strictObject({
  mime: z.enum(["image/png", "image/jpeg"]),
  bytes: z.int().min(1).max(accountAvatarLimits.inputBytes),
});
export const avatarNormalizedMetadata = z.strictObject({
  mime: z.literal("image/png"),
  bytes: z.int().min(1).max(accountAvatarLimits.normalizedBytes),
  width: z.int().min(1).max(accountAvatarLimits.normalizedEdge),
  height: z.int().min(1).max(accountAvatarLimits.normalizedEdge),
});

const id = z.uuid();
const pointer = z.strictObject({ objectId: id, revision: id });
const enrolledOwner = z.strictObject({ ownerId: id, sessionId: id, assurance: z.literal("aal2") });
const operationIdentity = {
  ownerId: id,
  sessionId: id,
  candidateId: id,
  expected: pointer.nullable(),
};
const operation = z.discriminatedUnion("state", [
  z.strictObject({ ...operationIdentity, state: z.literal("recorded"), raster: avatarNormalizedMetadata }),
  z.strictObject({ ...operationIdentity, state: z.literal("uploaded") }),
  z.strictObject({ ...operationIdentity, state: z.literal("uncertain") }),
  z.strictObject({ ...operationIdentity, state: z.literal("abandoned") }),
  z.strictObject({ ...operationIdentity, state: z.literal("committed"), committedRevision: id }),
]);
// Both the owner/session and these state records come from a trusted server
// adapter. A client must not supply or override any of these records.
const trustedState = z.strictObject({
  owner: enrolledOwner,
  active: pointer.nullable(),
  operation,
});

export type AvatarReplacementDecision =
  | { action: "blocked" | "complete" | "reconcile" }
  | { action: "upload-candidate" | "compare-and-set-pointer" | "delete-abandoned-candidate" | "delete-retired-object"; objectId: string };

type Pointer = z.infer<typeof pointer>;
function samePointer(left: Pointer | null, right: Pointer | null) {
  return left === null ? right === null : right !== null && left.objectId === right.objectId && left.revision === right.revision;
}

/**
 * Decide one next step; this function authorizes nothing and performs no I/O.
 * A trusted storage adapter must mint unused immutable IDs, durably record
 * transitions, and recheck owner/session/pointer atomically before acting on
 * any proposed decision. Reconcile before a retry after an ambiguous outcome.
 */
export function decideAvatarReplacement(input: unknown): AvatarReplacementDecision {
  const parsed = trustedState.safeParse(input);
  if (!parsed.success) return { action: "blocked" };
  const { owner, active, operation: current } = parsed.data;
  if (owner.ownerId !== current.ownerId || owner.sessionId !== current.sessionId ||
      current.candidateId === current.expected?.objectId) return { action: "blocked" };

  if (current.state === "uncertain") return { action: "reconcile" };
  if (current.state === "committed") {
    // Cleanup can advance here only while the authoritative pointer confirms
    // this commit exactly. A later replacement or removal needs the journal’s
    // separate reconciliation, not extrapolation from a superseded operation.
    if (current.committedRevision === current.expected?.revision || active?.revision !== current.committedRevision ||
        active.objectId !== current.candidateId) return { action: "reconcile" };
    const retired = current.expected?.objectId;
    return retired ? { action: "delete-retired-object", objectId: retired } : { action: "complete" };
  }

  // A contradictory or potentially promoted candidate must not be removed.
  if (active?.objectId === current.candidateId) return { action: "reconcile" };
  if (current.state === "abandoned") return { action: "delete-abandoned-candidate", objectId: current.candidateId };
  if (!samePointer(active, current.expected)) return { action: "reconcile" };
  return current.state === "recorded" ? { action: "upload-candidate", objectId: current.candidateId }
    : { action: "compare-and-set-pointer", objectId: current.candidateId };
}
