import { GuestProjectError, manualCopyKey, transactForGuest, type StoreName } from "@/browser/guest-project-db";
import { prepareArtwork } from "@/browser/prepare-artwork";
import { artworkRetention, inspectArtwork, MAX_NORMALIZED_BYTES, type ArtworkRetention } from "@/services/artwork";
import {
  approvedPublicKit, assessManualReadiness, editorialDraft, editorialProjection, initialEditorialDraft, manualCopyDraft, manualCopyFields, manualCopyProjection,
  type EditorialDraft, type EditorialFields, type ManualCopyDraft, type ManualCopyFields,
} from "@/services/editorial-kit";
import { guestLanguage } from "@/services/guest-language";
import { guestProject, guestProjectDraft, guestProjectId, guestTopic, type GuestProject } from "@/services/guest-project";
import { readQuickFixture, type QuickKit } from "@/services/generation/quick";
import { changeSectionLock, type ReleaseSection } from "@/services/generation/section-change";
import { validateLocalReviewPhraseArray } from "@/services/local-review-phrases";
import { privateTextBytes, privateTextSourceLimit, privateTextTotalByteLimit, retainPrivateTextSource, type PreparedTextSource, type TextRetention } from "@/services/private-text";

import {
  normalizeReleaseContext, releaseContextData, releaseContextDraft, sameReleaseContext, type ReleaseContextDraft,
} from "@/services/release-context";

export { GuestProjectError, guestStorageMessage } from "@/browser/guest-project-db";
export { createGuestProject } from "@/browser/guest-project-create-storage";

function isGuestRowOwnedBy(row: unknown, ownerId: string): boolean {
  if (!row || typeof row !== "object" || !("owner" in row)) return false;
  const { owner } = row;
  return Boolean(owner && typeof owner === "object" && "scope" in owner && owner.scope === "guest" &&
    "id" in owner && owner.id === ownerId);
}

function decodeProject(value: unknown): GuestProject {
  const parsed = guestProject.safeParse(value);
  if (!parsed.success) throw new GuestProjectError("unreadable");
  return parsed.data;
}

export function listGuestProjects(): Promise<GuestProject[]> {
  return transactForGuest<GuestProject[]>(["projects"], "readonly", (ownerId, tx, read, finish) => {
    if (ownerId === undefined) {
      finish([]);
      return;
    }
    read(tx.objectStore("projects").getAll(), (rows: unknown[]) => finish(
      rows.filter(row => isGuestRowOwnedBy(row, ownerId)).map(decodeProject)
        .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt) || a.id.localeCompare(b.id)),
    ));
  });
}

function nextStep(project: GuestProject, row: unknown) {
  const copy = storedManualCopy(row, project);
  if (copy && copy.inputRevision !== project.revision) return "Review brief";
  if (!copy?.draft.title.trim()) return "Write a title";
  if (!copy.draft.description.trim()) return "Add description";
  if (approvedPublicKit(copy.draft, copy.draft.revision)) return "Approved";
  return assessManualReadiness(copy.draft).canApprove ? "Review copy" : "Check copy";
}

export type ShelfEntry = { project: GuestProject; publicTitle?: string; next: ReturnType<typeof nextStep> | "Check saved draft" };

// One owner-scoped snapshot, with no private image reads and only the current title indexed for search.
export function listReleaseShelf(): Promise<ShelfEntry[]> {
  return transactForGuest<ShelfEntry[]>(["projects", "kits"], "readonly", (ownerId, tx, read, finish) => {
    if (!ownerId) return finish([]);
    read(tx.objectStore("projects").getAll(), (rows: unknown[]) => {
      const projects = rows.filter(row => isGuestRowOwnedBy(row, ownerId)).map(decodeProject)
        .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt) || a.id.localeCompare(b.id));
      let remaining = projects.length;
      if (!remaining) return finish([]);
      const entries: ShelfEntry[] = [];
      projects.forEach((project, index) => {
        read(tx.objectStore("kits").get(manualCopyKey(project.id)), (row: unknown) => {
          try {
            const copy = storedManualCopy(row, project);
            const publicTitle = copy?.inputRevision === project.revision ? copy.draft.title : "";
            entries[index] = { project, publicTitle, next: nextStep(project, row) };
          } catch (error) {
            if (!(error instanceof GuestProjectError) || error.issue !== "unreadable") throw error;
            entries[index] = { project, next: "Check saved draft" };
          }
          if (--remaining === 0) finish(entries);
        });
      });
    });
  });
}

export function getGuestProject(id: string): Promise<GuestProject | null> {
  const parsed = guestProjectId.safeParse(id);
  if (!parsed.success) return Promise.resolve(null);
  return transactForGuest<GuestProject | null>(["projects"], "readonly", (ownerId, tx, read, finish) => {
    if (ownerId === undefined) {
      finish(null);
      return;
    }
    read(tx.objectStore("projects").get(parsed.data), (row: unknown) => finish(
      isGuestRowOwnedBy(row, ownerId) ? decodeProject(row) : null,
    ));
  });
}

function changeDraft<T>(
  id: string, expectedRevision: string, update: (store: IDBObjectStore, current: GuestProject, tx: IDBTransaction) => T,
  stores: StoreName[] = ["projects"],
): Promise<T> {
  return transactForGuest<T>(stores, "readwrite", (ownerId, tx, read, finish) => {
    if (ownerId === undefined) throw new GuestProjectError("missing");
    const projects = tx.objectStore("projects");
    read(projects.get(id), (row) => {
      if (!isGuestRowOwnedBy(row, ownerId)) throw new GuestProjectError("missing");
      const current = decodeProject(row);
      if (current.revision !== expectedRevision) throw new GuestProjectError("stale");
      finish(update(projects, current, tx));
    });
  });
}

const storedGuestPreferences = guestProjectDraft.pick({ type: true }).extend({ language: guestLanguage });

export async function saveGuestProjectPreferences(project: GuestProject, values: unknown): Promise<GuestProject> {
  const parsed = storedGuestPreferences.safeParse(values);
  if (!parsed.success) throw new GuestProjectError("write");
  return changeDraft(project.id, project.revision, (destination, current) => {
    if (current.owner.id !== project.owner.id) throw new GuestProjectError("stale");
    const { language, type } = parsed.data;
    if (current.language === language && current.type === type) return current;
    // This only changes the local input edition. Keep existing copy, assets and
    // sources; the old copy still needs the existing carry/re-approve workflow.
    const updated = guestProject.parse({
      ...current, language, type, revision: crypto.randomUUID(), updatedAt: new Date().toISOString(),
    });
    if (type === undefined) delete updated.type;
    destination.put(updated);
    return updated;
  });
}

export async function saveGuestPrivateReviewPhrases(project: GuestProject, values: unknown): Promise<GuestProject> {
  const parsed = validateLocalReviewPhraseArray(values);
  if (!parsed.ok) throw new GuestProjectError("write");
  return changeDraft(project.id, project.revision, (destination, current) => {
    if (current.owner.id !== project.owner.id) throw new GuestProjectError("stale");
    const prior = current.protectedFacts ?? [];
    const { phrases } = parsed;
    if (prior.length === phrases.length && prior.every((phrase, index) => phrase === phrases[index])) return current;
    // The private declaration only belongs to this local input revision.
    const updated = guestProject.parse({
      ...current, protectedFacts: phrases, revision: crypto.randomUUID(), updatedAt: new Date().toISOString(),
    });
    if (!phrases.length) delete updated.protectedFacts;
    destination.put(updated);
    return updated;
  });
}

// Update sources and the input revision together. Previous kit rows remain
// untouched; the Quick flow reads them only for an exact input revision.
export async function saveGuestReleaseContext(project: GuestProject, draft: ReleaseContextDraft): Promise<GuestProject> {
  const input = releaseContextDraft.parse(draft);
  return changeDraft(project.id, project.revision, (destination, current) => {
    if (current.owner.id !== project.owner.id) throw new GuestProjectError("stale");
    const { releaseContext: previous, sourceIds: previousIds, ...rest } = current;
    const releaseContext = normalizeReleaseContext(input, previous, () => crypto.randomUUID());
    if (sameReleaseContext(previous, releaseContext)) return current;

    const priorContextIds = new Set(previous?.sources.map(({ id }) => id));
    const sourceIds = [
      ...(previousIds ?? []).filter((id) => !priorContextIds.has(id)),
      ...releaseContextData(releaseContext).evidence.map(({ id }) => id),
    ];
    const updated = guestProject.parse({
      ...rest,
      ...(releaseContext ? { releaseContext } : {}),
      ...(sourceIds.length ? { sourceIds } : {}),
      revision: crypto.randomUUID(),
      updatedAt: new Date().toISOString(),
    });
    destination.put(updated);
    return updated;
  });
}

type AttachTextResult = { state: "saved"; project: GuestProject } | { state: "limit" | "duplicate" };

export function attachGuestTextSource(
  project: GuestProject, prepared: PreparedTextSource, retention: TextRetention,
): Promise<AttachTextResult> {
  return changeDraft<AttachTextResult>(project.id, project.revision, (destination, current) => {
    if (current.owner.id !== project.owner.id) throw new GuestProjectError("stale");
    const existing = current.textSources ?? [];
    if (existing.length >= privateTextSourceLimit || privateTextBytes(existing) + prepared.bytes > privateTextTotalByteLimit) {
      return { state: "limit" };
    }
    if (existing.some(({ name, kind, text }) => name === prepared.name && kind === prepared.kind && text === prepared.text)) {
      return { state: "duplicate" };
    }

    const updatedAt = new Date().toISOString();
    const source = retainPrivateTextSource(prepared, retention, updatedAt, () => crypto.randomUUID());
    const updated = guestProject.parse({
      ...current,
      textSources: [...existing, source],
      sourceIds: [...new Set([...(current.sourceIds ?? []), ...source.spans.map(({ id }) => id)])],
      revision: crypto.randomUUID(),
      updatedAt,
    });
    destination.put(updated);
    return { state: "saved", project: updated };
  });
}

export function removeGuestTextSource(project: GuestProject, sourceId: string): Promise<GuestProject> {
  return changeDraft(project.id, project.revision, (destination, current) => {
    if (current.owner.id !== project.owner.id) throw new GuestProjectError("stale");
    const { textSources: existing, sourceIds: oldIds, ...rest } = current;
    const removed = existing?.find(({ id }) => id === sourceId);
    if (!removed || !existing) throw new GuestProjectError("missing");
    const remaining = existing.filter(({ id }) => id !== sourceId);
    const removedIds = new Set(removed.spans.map(({ id }) => id));
    const sourceIds = oldIds?.filter((id) => !removedIds.has(id)) ?? [];
    const updated = guestProject.parse({
      ...rest,
      ...(remaining.length ? { textSources: remaining } : {}),
      ...(sourceIds.length ? { sourceIds } : {}),
      revision: crypto.randomUUID(),
      updatedAt: new Date().toISOString(),
    });
    destination.put(updated);
    return updated;
  });
}

export type RenameReview = {
  topic: string;
  sample: { kitId: string; editorialRevision: string; approved: boolean } | null;
  manual: ManualCopyStamp | null;
};

type RenameResult =
  | { state: "saved"; project: GuestProject }
  | { state: "review"; review: RenameReview };

function renameSampleImpact(row: unknown, project: GuestProject): RenameReview["sample"] {
  if (row === undefined) return null;
  if (!row || typeof row !== "object" || !("ownerId" in row) || row.ownerId !== project.owner.id ||
      !("inputRevision" in row) || !guestProjectId.safeParse(row.inputRevision).success) {
    throw new GuestProjectError("unreadable");
  }
  // Kits from a previous input revision are already out of date.
  if (row.inputRevision !== project.revision) return null;
  const kit = readQuickFixture("result" in row ? row.result : undefined, {
    id: project.id, inputRevision: project.revision,
  });
  if (!kit) throw new GuestProjectError("unreadable");
  const edits = "editorial" in row && row.editorial !== undefined ? editorialDraft.safeParse(row.editorial) : null;
  if (edits && !edits.success) throw new GuestProjectError("unreadable");
  return {
    kitId: kit.kit.id,
    editorialRevision: edits ? edits.data.revision : kit.kit.id,
    approved: edits !== null && edits.data.approvedRevision !== null,
  };
}

export async function renameGuestProject(
  project: GuestProject, topic: string, reviewed: RenameReview | null,
): Promise<RenameResult> {
  const name = guestTopic.parse(topic);
  // Generating, editing or approving a kit does not rotate the project's
  // revision. Check both rows in the same transaction as the rename.
  return transactForGuest<RenameResult>(["projects", "kits"], "readwrite", (ownerId, tx, read, finish) => {
    if (ownerId !== project.owner.id) throw new GuestProjectError("missing");
    const projects = tx.objectStore("projects");
    read(projects.get(project.id), (row: unknown) => {
      if (!isGuestRowOwnedBy(row, ownerId)) throw new GuestProjectError("missing");
      const current = decodeProject(row);
      if (current.revision !== project.revision) throw new GuestProjectError("stale");
      if (current.topic === name) {
        finish({ state: "saved", project: current });
        return;
      }
      const kits = tx.objectStore("kits");
      read(kits.get(project.id), (saved: unknown) => {
        const sample = renameSampleImpact(saved, current);
        read(kits.get(manualCopyKey(project.id)), (row: unknown) => {
          const copy = storedManualCopy(row, current);
          const manual = copy?.inputRevision === current.revision ? manualCopyStamp(copy) : null;
          const impact = sample || manual ? { topic: name, sample, manual } : null;
          if (impact && !reviewed) {
            finish({ state: "review", review: impact });
            return;
          }
          if (reviewed && (!impact || JSON.stringify(reviewed) !== JSON.stringify(impact))) {
            throw new GuestProjectError("stale");
          }
          const updated = guestProject.parse({
            ...current, topic: name, revision: crypto.randomUUID(), updatedAt: new Date().toISOString(),
          });
          projects.put(updated);
          finish({ state: "saved", project: updated });
        });
      });
    });
  });
}

export type GuestEditorialScope = Pick<GuestProject, "id" | "owner" | "revision">;

function currentEdition(row: unknown, project: GuestEditorialScope): boolean {
  if (!isGuestRowOwnedBy(row, project.owner.id)) return false;
  const current = decodeProject(row);
  return current.id === project.id &&
    current.owner.id === project.owner.id && current.revision === project.revision;
}

export type StoredManualCopy = Readonly<{ inputRevision: string; draft: ManualCopyDraft }>;
export type ManualCopyStamp = Readonly<{ inputRevision: string; revision: string; approvedRevision: string | null }>;

// Distinct keys keep legacy generated/template bytes intact. Existing IndexedDB
// v3 uses a string keyPath; no schema upgrade or record conversion is needed.

function storedManualCopy(raw: unknown, project: GuestEditorialScope): StoredManualCopy | null {
  if (raw === undefined) return null;
  if (!raw || typeof raw !== "object" || !("kind" in raw) || raw.kind !== "manual-copy-v1" ||
      !("projectId" in raw) || raw.projectId !== manualCopyKey(project.id) ||
      !("ownerProjectId" in raw) || raw.ownerProjectId !== project.id ||
      !("ownerId" in raw) || raw.ownerId !== project.owner.id ||
      !("inputRevision" in raw) || !("draft" in raw)) throw new GuestProjectError("unreadable");
  const input = guestProjectId.safeParse(raw.inputRevision);
  const draft = manualCopyDraft.safeParse(raw.draft);
  if (!input.success || !draft.success) throw new GuestProjectError("unreadable");
  return { inputRevision: input.data, draft: draft.data };
}

export function manualCopyStamp(copy: StoredManualCopy): ManualCopyStamp {
  return { inputRevision: copy.inputRevision, revision: copy.draft.revision, approvedRevision: copy.draft.approvedRevision };
}

function sameManualStamp(copy: StoredManualCopy | null, expected: ManualCopyStamp | null): boolean {
  if (!copy || !expected) return copy === null && expected === null;
  const actual = manualCopyStamp(copy);
  return actual.inputRevision === expected.inputRevision && actual.revision === expected.revision &&
    actual.approvedRevision === expected.approvedRevision;
}

function accessManualCopy<T>(
  project: GuestEditorialScope,
  mode: IDBTransactionMode,
  use: (copy: StoredManualCopy | null, save: (draft: ManualCopyDraft) => StoredManualCopy) => T,
): Promise<T> {
  return transactForGuest<T>(["projects", "kits"], mode, (ownerId, tx, read, finish) => {
    if (ownerId !== project.owner.id) throw new GuestProjectError("stale");
    read(tx.objectStore("projects").get(project.id), row => {
      if (!currentEdition(row, project)) throw new GuestProjectError("stale");
      const kits = tx.objectStore("kits");
      read(kits.get(manualCopyKey(project.id)), (row: unknown) => {
        const saved = storedManualCopy(row, project);
        finish(use(saved, draft => {
          const next = { inputRevision: project.revision, draft };
          kits.put({
            kind: "manual-copy-v1", projectId: manualCopyKey(project.id),
            ownerProjectId: project.id, ownerId, ...next,
          });
          return next;
        }));
      });
    });
  });
}

export function readGuestManualCopy(project: GuestEditorialScope): Promise<StoredManualCopy | null> {
  return accessManualCopy(project, "readonly", copy => copy);
}

export function saveGuestManualCopy(
  project: GuestEditorialScope, expected: ManualCopyStamp | null, fields: ManualCopyFields, approve: boolean,
): Promise<StoredManualCopy> {
  return accessManualCopy(project, "readwrite", (current, save) => {
    if (!sameManualStamp(current, expected) || (current && current.inputRevision !== project.revision)) {
      throw new GuestProjectError("stale");
    }
    const checked = manualCopyFields.safeParse(fields);
    if (!checked.success || (approve && !manualCopyProjection(checked.data).success)) throw new GuestProjectError("write");
    const revision = crypto.randomUUID();
    return save(manualCopyDraft.parse({ ...checked.data, schemaVersion: 1, origin: "manual", revision,
      approvedRevision: approve ? revision : null }));
  });
}

export function carryGuestManualCopy(
  project: GuestEditorialScope, expected: ManualCopyStamp,
): Promise<StoredManualCopy> {
  return accessManualCopy(project, "readwrite", (copy, save) => {
    if (!copy || !sameManualStamp(copy, expected) || copy.inputRevision === project.revision) {
      throw new GuestProjectError("stale");
    }
    // Explicitly reconsider this creator-authored text on the new input
    // revision. Never carry approval or copy template content into this lane.
    return save({ ...copy.draft, revision: crypto.randomUUID(), approvedRevision: null });
  });
}

export type PreviousGuestKit = Readonly<{
  stamp: Readonly<{ inputRevision: string; kitId: string; editorialRevision: string }>;
  selectedTitle: EditorialFields["selectedTitle"];
  titles: Readonly<EditorialFields["titles"]>;
  description: string;
  hashtags: string;
  tags: string;
  locks: readonly ReleaseSection[];
}>;

type GuestReleaseWorkspace = Readonly<{
  kit: QuickKit | null;
  previous: PreviousGuestKit | null;
  manual: StoredManualCopy | null;
}>;

function storedSample(row: unknown, scope: GuestEditorialScope) {
  if (row === undefined) return null;
  if (!row || typeof row !== "object" || !("projectId" in row) || row.projectId !== scope.id ||
      !("ownerId" in row) || row.ownerId !== scope.owner.id || !("inputRevision" in row) ||
      !("result" in row)) throw new GuestProjectError("unreadable");

  const revision = guestProjectId.safeParse(row.inputRevision);
  if (!revision.success) throw new GuestProjectError("unreadable");
  const kit = readQuickFixture(row.result, { id: scope.id, inputRevision: revision.data });
  if (!kit || new Set(kit.kit.locks).size !== kit.kit.locks.length) throw new GuestProjectError("unreadable");
  const rawEdits = "editorial" in row ? row.editorial : undefined;
  const editorial = rawEdits === undefined ? initialEditorialDraft(kit.kit) : editorialDraft.safeParse(rawEdits).data;
  if (!editorial) throw new GuestProjectError("unreadable");
  return { kit, editorial };
}

export type GuestDeleteReview = Readonly<{
  stamp: string;
  kit: "none" | "sample" | "approved" | "earlier";
  manualCopy: "none" | "draft" | "approved" | "earlier";
  hasContext: boolean;
  attachedTextCount: number;
  hasArtwork: boolean;
}>;

// Confirm the existing draft, kit and artwork rows together. A kit edit can
// change what will be deleted without changing the project input revision.
function withGuestDeleteReview<T>(
  project: GuestEditorialScope,
  mode: IDBTransactionMode,
  consume: (review: GuestDeleteReview, tx: IDBTransaction) => T,
): Promise<T> {
  return transactForGuest<T>(["projects", "kits", "artwork"], mode, (ownerId, tx, read, finish) => {
    if (ownerId !== project.owner.id) throw new GuestProjectError("missing");
    read(tx.objectStore("projects").get(project.id), (rawProject: unknown) => {
      if (!isGuestRowOwnedBy(rawProject, ownerId)) throw new GuestProjectError("missing");
      const current = decodeProject(rawProject);
      if (current.id !== project.id || current.revision !== project.revision) throw new GuestProjectError("stale");
      read(tx.objectStore("kits").get(current.id), (rawKit: unknown) => {
        const stored = storedSample(rawKit, current);
        read(tx.objectStore("kits").get(manualCopyKey(current.id)), (rawManual: unknown) => {
          const manual = storedManualCopy(rawManual, current);
          read(tx.objectStore("artwork").get(current.id), (rawArtwork: unknown) => {
            if (rawArtwork !== undefined && (!rawArtwork || typeof rawArtwork !== "object" ||
                !("projectId" in rawArtwork) || rawArtwork.projectId !== current.id ||
                !("ownerId" in rawArtwork) || rawArtwork.ownerId !== ownerId ||
                !("artworkId" in rawArtwork) || current.artwork?.retention !== "keep-resized" ||
                rawArtwork.artworkId !== current.artwork.id)) throw new GuestProjectError("unreadable");
            const stamp = JSON.stringify([
              ownerId, current.id, current.revision,
              stored ? [previousStamp(stored), stored.editorial.approvedRevision] : null,
              manual ? manualCopyStamp(manual) : null,
              rawArtwork === undefined ? null : current.artwork?.id,
            ]);
            finish(consume({
              stamp,
              kit: !stored ? "none" : stored.kit.kit.inputRevision !== current.revision ? "earlier" :
                stored.editorial.approvedRevision !== null ? "approved" : "sample",
              manualCopy: !manual ? "none" : manual.inputRevision !== current.revision ? "earlier" :
                manual.draft.approvedRevision ? "approved" : "draft",
              hasContext: current.releaseContext !== undefined,
              attachedTextCount: current.textSources?.length ?? 0,
              hasArtwork: current.artwork !== undefined,
            }, tx));
          });
        });
      });
    });
  });
}

export function reviewGuestProjectDeletion(project: GuestEditorialScope): Promise<GuestDeleteReview> {
  return withGuestDeleteReview(project, "readonly", review => review);
}

export function deleteGuestProject(project: GuestEditorialScope, reviewed: GuestDeleteReview): Promise<void> {
  return withGuestDeleteReview(project, "readwrite", (current, tx) => {
    if (current.stamp !== reviewed.stamp) throw new GuestProjectError("stale");
    tx.objectStore("kits").delete(project.id);
    tx.objectStore("kits").delete(manualCopyKey(project.id));
    tx.objectStore("artwork").delete(project.id);
    tx.objectStore("projects").delete(project.id);
  });
}

function previousStamp(stored: NonNullable<ReturnType<typeof storedSample>>): PreviousGuestKit["stamp"] {
  return {
    inputRevision: stored.kit.kit.inputRevision,
    kitId: stored.kit.kit.id,
    editorialRevision: stored.editorial.revision,
  };
}

export function getGuestReleaseWorkspace(project: GuestEditorialScope): Promise<GuestReleaseWorkspace> {
  return transactForGuest<GuestReleaseWorkspace>(["projects", "kits"], "readonly", (ownerId, tx, read, finish) => {
    if (ownerId !== project.owner.id) throw new GuestProjectError("missing");
    read(tx.objectStore("projects").get(project.id), (row) => {
      if (!currentEdition(row, project)) throw new GuestProjectError("stale");
      const kits = tx.objectStore("kits");
      read(kits.get(project.id), (row: unknown) => {
        const stored = storedSample(row, project);
        read(kits.get(manualCopyKey(project.id)), (rawManual: unknown) => {
          const manual = storedManualCopy(rawManual, project);
          if (!stored) {
            finish({ kit: null, previous: null, manual });
          } else if (stored.kit.kit.inputRevision === project.revision) {
            finish({ kit: stored.kit, previous: null, manual });
          } else {
            // Keep earlier template text readable, but never make it approvable
            // or copy it silently into the manual record.
            const { selectedTitle, titles, description, hashtags, tags } = stored.editorial;
            finish({ kit: null, manual, previous: {
              stamp: previousStamp(stored), selectedTitle, titles, description, hashtags, tags, locks: stored.kit.kit.locks,
            } });
          }
        });
      });
    });
  });
}

function accessEditorial<T>(
  project: GuestEditorialScope,
  kitId: string,
  mode: IDBTransactionMode,
  consume: (draft: EditorialDraft, kit: QuickKit["kit"],
    save: (next: EditorialDraft, locks?: ReleaseSection[]) => void) => T,
): Promise<T> {
  return transactForGuest<T>(["projects", "kits"], mode, (ownerId, tx, read, finish) => {
    if (ownerId !== project.owner.id) throw new GuestProjectError("stale");
    read(tx.objectStore("projects").get(project.id), row => {
      if (!currentEdition(row, project)) throw new GuestProjectError("stale");
      const kits = tx.objectStore("kits");
      read(kits.get(project.id), (saved: unknown) => {
        if (!saved || typeof saved !== "object" || !("ownerId" in saved) || !("inputRevision" in saved) || !("result" in saved) ||
            saved.ownerId !== project.owner.id || saved.inputRevision !== project.revision) {
          throw new GuestProjectError("stale");
        }
        const stored = storedSample(saved, project);
        if (!stored) throw new GuestProjectError("unreadable");
        const { kit, editorial } = stored;
        if (kit.kit.id !== kitId) throw new GuestProjectError("stale");

        finish(consume(editorial, kit.kit, (next, locks = kit.kit.locks) => kits.put({
          projectId: project.id, inputRevision: project.revision, ownerId: project.owner.id,
          result: { ...kit, kit: { ...kit.kit, locks } }, editorial: next,
        })));
      });
    });
  });
}

export function getGuestEditorial(project: GuestEditorialScope, kitId: string): Promise<EditorialDraft> {
  return accessEditorial(project, kitId, "readonly", draft => draft);
}

export type GuestEditorEdition = Readonly<{ draft: EditorialDraft; locks: readonly ReleaseSection[] }>;

export function getGuestEditorEdition(project: GuestEditorialScope, kitId: string): Promise<GuestEditorEdition> {
  return accessEditorial(project, kitId, "readonly", (draft, kit) => ({ draft, locks: kit.locks }));
}

export function setGuestSectionLock(
  project: GuestEditorialScope, kitId: string, expectedRevision: string, section: ReleaseSection, locked: boolean,
): Promise<GuestEditorEdition> {
  return accessEditorial(project, kitId, "readwrite", (draft, kit, save) => {
    const next = changeSectionLock({
      session: project.owner, project, draft,
      kit: { id: kit.id, projectId: kit.projectId, inputRevision: kit.inputRevision,
        contextVersion: kit.contextVersion, locks: kit.locks },
    }, { section, expectedRevision, locked }, crypto.randomUUID());
    if (next.status === "stale") throw new GuestProjectError("stale");
    if (next.status === "unchanged") return { draft, locks: kit.locks };
    if (next.status !== "proposed") throw new GuestProjectError("write");
    save(next.draft, next.locks);
    return { draft: next.draft, locks: next.locks };
  });
}

export function saveGuestEditorial(
  project: GuestEditorialScope,
  kitId: string,
  expectedRevision: string,
  fields: EditorialFields,
  approve: boolean,
): Promise<EditorialDraft> {
  return accessEditorial(project, kitId, "readwrite", (current, _kit, save) => {
    if (current.revision !== expectedRevision) throw new GuestProjectError("stale");
    const revision = crypto.randomUUID();
    const next = editorialDraft.parse({
      ...fields, schemaVersion: 1, revision, approvedRevision: approve ? revision : null,
    });
    if (approve && !editorialProjection(next).success) throw new GuestProjectError("write");
    save(next);
    return next;
  });
}

// Retain a normalized PNG only with the chosen policy. Sidecar and project
// metadata commit together so a failed replace cannot lose the last artwork.
function replaceGuestArtwork(project: GuestProject, prepared?: Awaited<ReturnType<typeof prepareArtwork>>) {
  return changeDraft(project.id, project.revision, (storage, current, tx) => {
    if (current.owner.id !== project.owner.id) throw new GuestProjectError("stale");
    const { artwork: previous, sourceIds: previousIds, ...rest } = current;
    const sourceIds = (previousIds ?? []).filter(id => id !== previous?.id);
    if (prepared) sourceIds.push(prepared.artwork.id);
    const updated = guestProject.parse({
      ...rest,
      ...(prepared ? { artwork: prepared.artwork } : {}),
      ...(sourceIds.length ? { sourceIds } : {}),
      revision: crypto.randomUUID(),
      updatedAt: new Date().toISOString(),
    });
    const artwork = tx.objectStore("artwork");
    if (prepared?.resized) {
      artwork.put({
        projectId: project.id, ownerId: current.owner.id, artworkId: prepared.artwork.id,
        blob: prepared.resized,
      });
    } else {
      artwork.delete(project.id);
    }
    storage.put(updated);
    return updated;
  }, ["projects", "artwork"]);
}

export async function saveGuestArtwork(project: GuestProject, file: File, retention: ArtworkRetention) {
  return replaceGuestArtwork(project, await prepareArtwork(file, artworkRetention.parse(retention)));
}

export function removeGuestArtwork(project: GuestProject) {
  return replaceGuestArtwork(project);
}

// Read only the retained, normalized image for this exact local input edition.
// A palette, a complete guest project, or an artwork ID alone is not consent.
export async function getGuestPreviewArtwork(project: GuestEditorialScope, artworkId: string): Promise<Blob> {
  const image = await transactForGuest<{ blob: Blob; width: number; height: number }>(
    ["projects", "artwork"], "readonly", (ownerId, tx, read, finish) => {
      if (!ownerId || ownerId !== project.owner.id) throw new GuestProjectError("stale");
      read(tx.objectStore("projects").get(project.id), (row: unknown) => {
        if (!isGuestRowOwnedBy(row, ownerId)) throw new GuestProjectError("missing");
        const current = decodeProject(row);
        const artwork = current.artwork;
        if (current.id !== project.id || current.revision !== project.revision ||
            artwork?.retention !== "keep-resized" || artwork.id !== artworkId ||
            !current.sourceIds?.includes(artworkId)) throw new GuestProjectError("stale");

        read(tx.objectStore("artwork").get(current.id), (asset: unknown) => {
          if (!asset || typeof asset !== "object" ||
              !("projectId" in asset) || asset.projectId !== current.id ||
              !("ownerId" in asset) || asset.ownerId !== ownerId ||
              !("artworkId" in asset) || asset.artworkId !== artwork.id ||
              !("blob" in asset) || !(asset.blob instanceof Blob) ||
              asset.blob.type !== "image/png" || !asset.blob.size || asset.blob.size > MAX_NORMALIZED_BYTES) {
            throw new GuestProjectError("unreadable");
          }
          finish({ blob: asset.blob, width: artwork.width, height: artwork.height });
        });
      });
    },
  );
  const png = inspectArtwork(await image.blob.arrayBuffer(), "image/png");
  if (png.width !== image.width || png.height !== image.height) throw new GuestProjectError("unreadable");
  return image.blob;
}
