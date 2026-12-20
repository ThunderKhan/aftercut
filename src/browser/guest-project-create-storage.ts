import type { prepareArtwork } from "@/browser/prepare-artwork";
import { GuestProjectError, guestKey, manualCopyKey, transact, type StoreName } from "@/browser/guest-project-db";
import { artworkMetadata, inspectArtwork, MAX_NORMALIZED_BYTES } from "@/services/artwork";
import { approvedPublicKit, manualCopyDraft, manualCopyFields, manualCopyProjection, type EditorialDraft, type ManualCopyFields, type PublicKit } from "@/services/editorial-kit";
import { guestProject, guestProjectDraft, guestProjectId, guestTopic, type GuestProject } from "@/services/guest-project";
import { preparedTextSource, privateTextBytes, privateTextSourceLimit, privateTextTotalByteLimit, retainPrivateTextSource, type PreparedTextSource } from "@/services/private-text";
import { asReleaseContextDraft, normalizeReleaseContext, releaseContextData, releaseContextDraft } from "@/services/release-context";

export function createGuestProject(
  input: unknown,
  privateBrief = "",
  reference?: { readonly prepared: Awaited<ReturnType<typeof prepareArtwork>>; readonly keepImage: boolean },
  textReferences: readonly PreparedTextSource[] = [],
  manual?: ManualCopyFields,
): Promise<GuestProject> {
  return insertGuestProject(input, privateBrief, reference, textReferences, manual);
}

async function insertGuestProject(
  input: unknown,
  privateBrief: string,
  reference: Parameters<typeof createGuestProject>[2],
  textReferences: readonly PreparedTextSource[],
  manual: ManualCopyFields | undefined,
  approved?: PublicKit,
): Promise<GuestProject> {
  const draft = guestProjectDraft.parse(input);
  const checkedManual = manual === undefined ? undefined : manualCopyFields.safeParse(manual);
  if (checkedManual && !checkedManual.success) throw new GuestProjectError("write");
  const authored = checkedManual?.data;
  const hasAuthoredCopy = authored !== undefined && Object.values(authored).some(value => value.trim().length > 0);
  if (approved) {
    // Refuse lossy conversions. Approval covers exactly the four public fields.
    const projection = authored && manualCopyProjection(authored);
    if (!projection?.success || JSON.stringify(projection.data) !== JSON.stringify(approved)) {
      throw new GuestProjectError("write");
    }
  }
  const context = privateBrief.trim()
    ? releaseContextDraft.parse({ ...asReleaseContextDraft(), brief: privateBrief })
    : null;
  if (textReferences.length > privateTextSourceLimit || privateTextBytes(textReferences) > privateTextTotalByteLimit) {
    throw new GuestProjectError("write");
  }
  const preparedTexts: PreparedTextSource[] = [];
  for (const textReference of textReferences) {
    const parsed = preparedTextSource.safeParse(textReference);
    if (!parsed.success) throw new GuestProjectError("write");
    const prepared = parsed.data;
    if (preparedTexts.some(({ name, kind, text }) =>
      name === prepared.name && kind === prepared.kind && text === prepared.text)) throw new GuestProjectError("write");
    preparedTexts.push(prepared);
  }
  let artwork: GuestProject["artwork"];
  let resized: Blob | undefined;
  if (reference) {
    const preview = artworkMetadata.parse(reference.prepared.artwork);
    if (preview.retention !== "keep-resized") throw new GuestProjectError("write");
    artwork = { ...preview, retention: reference.keepImage ? "keep-resized" : "discard-image" };
    if (reference.keepImage) {
      const png = reference.prepared.resized;
      if (!(png instanceof Blob) || png instanceof File || png.type !== "image/png" || !png.size || png.size > MAX_NORMALIZED_BYTES) {
        throw new GuestProjectError("write");
      }
      const bytes = await png.arrayBuffer();
      const image = inspectArtwork(bytes, "image/png");
      if (image.width !== artwork.width || image.height !== artwork.height) throw new GuestProjectError("write");
      // prepareArtwork provides pixel-only PNG, not the original or filename.
      resized = new Blob([bytes], { type: "image/png" });
    }
  }
  const stores: StoreName[] = ["projects", "meta"];
  if (resized) stores.push("artwork");
  if (hasAuthoredCopy) stores.push("kits");
  return transact(stores, "readwrite", (tx, read, finish) => {
    const meta = tx.objectStore("meta");
    read(meta.get(guestKey), (savedOwner) => {
      const ownerId = savedOwner === undefined ? crypto.randomUUID() : guestProjectId.safeParse(savedOwner).data;
      if (!ownerId) throw new GuestProjectError("unreadable");
      if (savedOwner === undefined) meta.add(ownerId, guestKey);
      const now = new Date().toISOString();
      const releaseContext = context
        ? normalizeReleaseContext(context, undefined, () => crypto.randomUUID())
        : undefined;
      const sourceIds = releaseContextData(releaseContext).evidence.map(({ id }) => id);
      if (artwork) sourceIds.push(artwork.id);
      const textSources = preparedTexts.map(prepared => retainPrivateTextSource(prepared, "until-removed", now, () => crypto.randomUUID()));
      for (const source of textSources) sourceIds.push(...source.spans.map(({ id }) => id));
      const created = guestProject.parse({
        ...draft,
        ...(releaseContext ? { releaseContext } : {}),
        ...(artwork ? { artwork } : {}),
        ...(textSources.length ? { textSources } : {}),
        ...(sourceIds.length ? { sourceIds } : {}),
        schemaVersion: 1,
        id: crypto.randomUUID(),
        owner: { scope: "guest", id: ownerId },
        revision: crypto.randomUUID(),
        createdAt: now,
        updatedAt: now,
      });
      tx.objectStore("projects").add(created);
      if (artwork && resized) {
        tx.objectStore("artwork").add({ projectId: created.id, ownerId, artworkId: artwork.id, blob: resized });
      }
      if (hasAuthoredCopy) {
        const revision = crypto.randomUUID();
        const copy = manualCopyDraft.parse({
          ...authored, schemaVersion: 1, origin: "manual",
          revision, approvedRevision: approved ? revision : null,
        });
        // The first explicit save commits copy and inputs together. There is
        // no project record to open if any part of this transaction aborts.
        tx.objectStore("kits").add({
          kind: "manual-copy-v1", projectId: manualCopyKey(created.id),
          ownerProjectId: created.id, ownerId, inputRevision: created.revision, draft: copy,
        });
      }
      finish(created);
    });
  });
}

// The explicit save action approves an identical local copy in the same
// transaction. Never persist the source revision, receipt or generation inputs.
export async function saveApprovedCopyAsBrowserDraft(draft: EditorialDraft): Promise<GuestProject> {
  const approved = approvedPublicKit(draft, draft.revision);
  if (!approved) throw new GuestProjectError("write");
  const { title, description, hashtags, tags } = approved;
  const name = guestTopic.safeParse(title);
  return insertGuestProject({ topic: name.success ? name.data : "Release copy" }, "", undefined, [], {
    title, description, hashtags: hashtags.join(" "), tags: tags.join("\n"),
  }, approved);
}
