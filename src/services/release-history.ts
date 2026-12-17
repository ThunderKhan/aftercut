import { z } from "zod";

import { approvedPublicKit, editorialDraft, type PublicKit } from "@/services/editorial-kit";
import { generation, project } from "@/services/release-contract";

const id = z.uuid();
const utc = z.iso.datetime();
const ownedProject = z.strictObject({ projectId: id, owner: project.shape.owner });
const generationIdentity = generation.pick({
  id: true, projectId: true, inputRevision: true, mode: true, provider: true, model: true,
});
const edition = ownedProject.extend({ inputRevision: id, kitId: id, generation: generationIdentity });
type Edition = z.infer<typeof edition>;

function matchesGeneration(value: Edition): boolean {
  return value.generation.projectId === value.projectId && value.generation.inputRevision === value.inputRevision;
}

const currentHead = edition.extend({ headRevision: id }).refine(matchesGeneration);
type CurrentHead = z.infer<typeof currentHead>;

// V1 stores only editorial metadata and the already-validated generation identity.
// Raw context/media, object addresses, credentials and publication/delivery consent
// are not admitted. This is not the future rich-text format or a migration.
const historyEntry = edition.extend({
  schemaVersion: z.literal(1),
  parentId: id.nullable(),
  restoredFrom: id.nullable(),
  savedAt: utc,
  draft: editorialDraft,
}).refine(value => matchesGeneration(value) &&
  value.parentId !== value.draft.revision && value.restoredFrom !== value.draft.revision &&
  (value.restoredFrom === null || (value.parentId !== null && value.restoredFrom !== value.parentId)));
type HistoryEntry = z.infer<typeof historyEntry>;

const restoreCommand = z.strictObject({
  expectedHead: id,
  sourceRevision: id,
  confirmed: z.literal(true),
});
const newStamp = z.strictObject({ revision: id, savedAt: utc });

function sameProject(left: Edition, right: Edition): boolean {
  return left.projectId === right.projectId &&
    left.owner.scope === right.owner.scope && left.owner.id === right.owner.id;
}

function sameEdition(left: Edition, right: Edition): boolean {
  return sameProject(left, right) && left.inputRevision === right.inputRevision && left.kitId === right.kitId &&
    left.generation.id === right.generation.id && left.generation.mode === right.generation.mode &&
    left.generation.provider === right.generation.provider && left.generation.model === right.generation.model;
}

function isCurrent(head: CurrentHead, entry: HistoryEntry): boolean {
  return head.headRevision === entry.draft.revision && sameEdition(head, entry);
}

// The head and record must be freshly read by the owning repository. An opaque
// revision ID or payload-provided owner is not evidence of ownership or currency.
export function projectApprovedHead(
  authoritativeHead: unknown, requestedRevision: string, storedEntry: unknown,
): PublicKit | null {
  const head = currentHead.safeParse(authoritativeHead);
  const entry = historyEntry.safeParse(storedEntry);
  if (!head.success || !entry.success || requestedRevision !== head.data.headRevision ||
      !isCurrent(head.data, entry.data)) return null;
  return approvedPublicKit(entry.data.draft, head.data.headRevision);
}

export type HistoryRestore =
  | { state: "invalid" | "stale" | "different-input" }
  | { state: "proposed"; expectedHead: CurrentHead; append: HistoryEntry };

const maxProofEntries = 128;
const ancestry = z.array(historyEntry).min(2).max(maxProofEntries);

// "shownAncestorChain" is the contiguous newest→selected proof, read from the
// owning store. No authorizations or writes here. The future repository must
// pin the authoritative scope again and atomically append + advance the head.
export function planHistoryRestore(
  authoritativeHead: unknown, shownAncestorChain: unknown, command: unknown, nextStamp: unknown,
): HistoryRestore {
  const head = currentHead.safeParse(authoritativeHead);
  const intent = restoreCommand.safeParse(command);
  const stamp = newStamp.safeParse(nextStamp);
  if (!head.success || !intent.success || !stamp.success ||
      !Array.isArray(shownAncestorChain) || shownAncestorChain.length < 2 ||
      shownAncestorChain.length > maxProofEntries) return { state: "invalid" };
  if (intent.data.expectedHead !== head.data.headRevision) return { state: "stale" };
  const proof = ancestry.safeParse(shownAncestorChain);
  if (!proof.success) return { state: "invalid" };

  const rows = proof.data;
  const front = rows[0];
  const target = rows.at(-1);
  if (!front || !target || !isCurrent(head.data, front) || target.draft.revision !== intent.data.sourceRevision) {
    return { state: "stale" };
  }
  const seen = new Set<string>();
  for (const [index, row] of rows.entries()) {
    const next = rows[index + 1];
    if (!sameProject(head.data, row) || seen.has(row.draft.revision) ||
        (next && row.parentId !== next.draft.revision)) return { state: "stale" };
    seen.add(row.draft.revision);
  }
  // The selected payload must be an earlier version of the same generated kit.
  // Other-input restore needs a deliberate drift/reconciliation workflow later.
  if (!sameEdition(head.data, target)) return { state: "different-input" };
  const { revision, savedAt } = stamp.data;
  if (seen.has(revision) || revision === target.kitId || revision === target.inputRevision ||
      revision === target.projectId || revision === target.generation.id) return { state: "invalid" };

  const appended = historyEntry.safeParse({
    ...target,
    parentId: head.data.headRevision,
    restoredFrom: target.draft.revision,
    savedAt,
    draft: { ...target.draft, revision, approvedRevision: null },
  });
  return appended.success
    ? { state: "proposed", expectedHead: head.data, append: appended.data }
    : { state: "invalid" };
}
