import { expect, it } from "vitest";

import { accountAvatarLimits, avatarNormalizedMetadata, avatarRasterInput,
  decideAvatarReplacement } from "@/services/account-avatar-lifecycle";

const ids = Array.from({ length: 9 }, (_, index) => `00000000-0000-4000-8000-00000000000${index + 1}`);
const [ownerId, sessionId, priorId, priorRevision, candidateId, committedRevision, nextSessionId, otherOwnerId] = ids;
const owner = { ownerId, sessionId, assurance: "aal2" };
const active = { objectId: priorId, revision: priorRevision };
const baseline = { ownerId, sessionId, candidateId, expected: active };
const uploaded = { ...baseline, state: "uploaded" };
const committed = { ...baseline, state: "committed", committedRevision };
const raster = { mime: "image/png", bytes: 4_096, width: 256, height: 192 };

it("bounds proposed still raster input and normalized metadata without accepting bytes or arbitrary metadata", () => {
  expect(avatarRasterInput.safeParse({ mime: "image/jpeg", bytes: 15_000 }).success).toBe(true);
  expect(avatarRasterInput.safeParse({ mime: "image/svg+xml", bytes: 100 }).success).toBe(false);
  expect(avatarRasterInput.safeParse({ mime: "image/png", bytes: accountAvatarLimits.inputBytes + 1 }).success).toBe(false);
  expect(avatarNormalizedMetadata.safeParse(raster).success).toBe(true);
  expect(avatarNormalizedMetadata.safeParse({ ...raster, width: accountAvatarLimits.normalizedEdge + 1 }).success).toBe(false);
  expect(avatarNormalizedMetadata.safeParse({ ...raster, filename: "test.png" }).success).toBe(false);
});

it("proposes a fresh candidate and then a conditional pointer switch, never cleanup before commit", () => {
  expect(decideAvatarReplacement({ owner, active, operation: { ...baseline, state: "recorded", raster } }))
    .toEqual({ action: "upload-candidate", objectId: candidateId });
  expect(decideAvatarReplacement({ owner, active, operation: uploaded }))
    .toEqual({ action: "compare-and-set-pointer", objectId: candidateId });
  expect(decideAvatarReplacement({ owner, active, operation: { ...uploaded, candidateId: priorId } }))
    .toEqual({ action: "blocked" });
});

it("blocks different owners, renewed sessions, lower assurance, and unexpected input fields", () => {
  for (const identity of [{ ...owner, ownerId: otherOwnerId }, { ...owner, sessionId: nextSessionId },
    { ...owner, assurance: "aal1" }, { ...owner, profileLabel: "Fixture" }]) {
    expect(decideAvatarReplacement({ owner: identity, active, operation: uploaded })).toEqual({ action: "blocked" });
  }
});

it("requires reconciliation for uncertain or stale writes without retrying or deleting", () => {
  expect(decideAvatarReplacement({ owner, active, operation: { ...baseline, state: "uncertain" } })).toEqual({ action: "reconcile" });
  expect(decideAvatarReplacement({ owner, active: { ...active, revision: committedRevision }, operation: uploaded }))
    .toEqual({ action: "reconcile" });
  expect(decideAvatarReplacement({ owner, active, operation: committed })).toEqual({ action: "reconcile" });
  expect(decideAvatarReplacement({ owner, active: null, operation: committed })).toEqual({ action: "reconcile" });
});

it("deletes only a proven retired or abandoned object, and never proposes deleting current", () => {
  const current = { objectId: candidateId, revision: committedRevision };
  expect(decideAvatarReplacement({ owner, active: current, operation: committed }))
    .toEqual({ action: "delete-retired-object", objectId: priorId });
  expect(decideAvatarReplacement({ owner, active: current, operation: { ...committed, expected: null } }))
    .toEqual({ action: "complete" });
  expect(decideAvatarReplacement({ owner, active, operation: { ...baseline, state: "abandoned" } }))
    .toEqual({ action: "delete-abandoned-candidate", objectId: candidateId });
  expect(decideAvatarReplacement({ owner, active: current, operation: { ...baseline, state: "abandoned" } }))
    .toEqual({ action: "reconcile" });
});
