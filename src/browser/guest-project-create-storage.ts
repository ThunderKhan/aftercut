import type { prepareArtwork } from "@/browser/prepare-artwork";
import { GuestProjectError, guestKey, manualCopyKey, transact, type StoreName } from "@/browser/guest-project-db";
import { artworkMetadata, inspectArtwork, MAX_NORMALIZED_BYTES } from "@/services/artwork";
import { manualCopyDraft, manualCopyFields, publicKit, type ManualCopyFields, type PublicKit } from "@/services/editorial-kit";
import { guestProject, guestProjectDraft, guestProjectId, guestTopic, type GuestProject } from "@/services/guest-project";
import { preparedTextSource, privateTextBytes, privateTextSourceLimit, privateTextTotalByteLimit, retainPrivateTextSource, type PreparedTextSource } from "@/services/private-text";
import { asReleaseContextDraft, normalizeReleaseContext, releaseContextData, releaseContextDraft } from "@/services/release-context";

export async function createGuestProject(
  input: unknown,
  privateBrief = "",
  reference?: { readonly prepared: Awaited<ReturnType<typeof prepareArtwork>>; readonly keepImage: boolean },
  textReferences: readonly PreparedTextSource[] = [],
  manual?: ManualCopyFields,
): Promise<GuestProject> {
  const draft = guestProjectDraft.parse(input);
  const checkedManual = manual === undefined ? undefined : manualCopyFields.safeParse(manual);
  if (checkedManual && !checkedManual.success) throw new GuestProjectError("write");
  const authored = checkedManual?.data;
  const hasAuthoredCopy = authored !== undefined && Object.values(authored).some(value => value.trim().length > 0);
  const context = privateBrief.trim()
    ? releaseContextDraft.parse({ ...asReleaseContextDraft(), brief: privateBrief })
    : null;
  if (textReferences.length > privateTextSourceLimit || privateTextBytes(textReferences) > privateTextTotalByteLimit) {
    throw new GuestProjectError("write");
  }
  const preparedTexts: PreparedTextSource[] = [];
  for (const textReference of textReferences) {
    const parsed = preparedTextSource.safeParse(textReference);
    if (!parsed.success || parsed.data.kind !== "txt") throw new GuestProjectError("write");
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
        const copy = manualCopyDraft.parse({
          ...authored, schemaVersion: 1, origin: "manual",
          revision: crypto.randomUUID(), approvedRevision: null,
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

// The connected UI passes the current explicitly approved projection only.
// Start a new, unapproved manual draft; never transfer its source receipt,
// permission, attachments, or any private input along with the public copy.
export function saveApprovedCopyAsBrowserDraft(approved: PublicKit): Promise<GuestProject> {
  const { title, description, hashtags, tags } = publicKit.parse(approved);
  const name = guestTopic.safeParse(title);
  return createGuestProject({ topic: name.success ? name.data : "Release copy" }, "", undefined, [], {
    title, description, hashtags: hashtags.join(" "), tags: tags.join("\n"),
  });
}
