import { z } from "zod";

import { assessReleaseReadiness } from "@/services/release-readiness";
import type { ReleaseResult } from "@/services/release-contract";

export type GeneratedKit = Extract<ReleaseResult, { ok: true }>["kit"];

const strategies = ["cinematic", "emotional", "curiosity", "discovery", "minimalist"] as const;
const strategy = z.enum(strategies);
const revision = z.uuid();
// Storage guardrails, not publishing limits or Unicode character counts.
export const editorialStorageLimits = {
  title: 500, description: 12_000, hashtags: 2_000, tags: 2_000,
} as const;

const titleDraft = z.string().max(editorialStorageLimits.title);

export const editorialDraft = z.strictObject({
  schemaVersion: z.literal(1),
  revision,
  approvedRevision: revision.nullable(),
  selectedTitle: strategy,
  titles: z.record(strategy, titleDraft),
  description: z.string().max(editorialStorageLimits.description),
  hashtags: z.string().max(editorialStorageLimits.hashtags),
  tags: z.string().max(editorialStorageLimits.tags),
}).refine(draft => draft.approvedRevision === null || draft.approvedRevision === draft.revision);

export type EditorialDraft = z.infer<typeof editorialDraft>;
export type EditorialFields = Omit<EditorialDraft, "schemaVersion" | "revision" | "approvedRevision">;

// Authored copy has one creator-written title, no generated strategies or receipt.
export const manualCopyFields = z.strictObject({
  title: titleDraft,
  description: z.string().max(editorialStorageLimits.description),
  hashtags: z.string().max(editorialStorageLimits.hashtags),
  tags: z.string().max(editorialStorageLimits.tags),
});
export type ManualCopyFields = z.infer<typeof manualCopyFields>;

export const manualCopyDraft = manualCopyFields.extend({
  schemaVersion: z.literal(1),
  origin: z.literal("manual"),
  revision,
  approvedRevision: revision.nullable(),
}).refine(draft => draft.approvedRevision === null || draft.approvedRevision === draft.revision);
export type ManualCopyDraft = z.infer<typeof manualCopyDraft>;

export const manualCopyFieldOrder = ["title", "description", "hashtags", "tags"] as const;
export type ManualCopyField = (typeof manualCopyFieldOrder)[number];
export type ManualCopyChoices = Partial<Record<ManualCopyField, "mine" | "saved">>;
export type ManualCopyRebase = Readonly<{
  fields: Readonly<ManualCopyFields>;
  conflicts: readonly Readonly<{ field: ManualCopyField; mine: string; saved: string }>[];
}>;

export function planManualCopyRebase(
  original: ManualCopyFields, mine: ManualCopyFields, saved: ManualCopyFields,
): ManualCopyRebase {
  const fields = { ...saved };
  const conflicts: ManualCopyRebase["conflicts"][number][] = [];
  for (const field of manualCopyFieldOrder) {
    if (mine[field] === original[field]) continue;
    if (saved[field] === original[field] || saved[field] === mine[field]) fields[field] = mine[field];
    else conflicts.push({ field, mine: mine[field], saved: saved[field] });
  }
  return { fields, conflicts };
}

/** This only produces text for review. It cannot carry a revision or an approval. */
export function applyManualCopyRebase(plan: ManualCopyRebase, choices: ManualCopyChoices): ManualCopyFields | null {
  const fields = { ...plan.fields };
  for (const { field, mine, saved } of plan.conflicts) {
    const choice = choices[field];
    if (choice !== "mine" && choice !== "saved") return null;
    fields[field] = choice === "mine" ? mine : saved;
  }
  return fields;
}

export type EditorialConflict = { field: string; savedValue: string };

export function reconcileEditorialFields(base: EditorialFields, local: EditorialFields, saved: EditorialFields) {
  const conflicts: EditorialConflict[] = [];
  function choose<T extends string>(field: string, previous: T, own: T, newest: T): T {
    if (own === previous) return newest;
    if (newest !== previous && newest !== own) conflicts.push({ field, savedValue: newest });
    return own;
  }

  const titles = { ...saved.titles };
  for (const name of strategies) {
    titles[name] = choose(`${name} title`, base.titles[name], local.titles[name], saved.titles[name]);
  }
  const fields: EditorialFields = {
    selectedTitle: choose("Title strategy", base.selectedTitle, local.selectedTitle, saved.selectedTitle),
    titles,
    description: choose("Description", base.description, local.description, saved.description),
    hashtags: choose("Hashtags", base.hashtags, local.hashtags, saved.hashtags),
    tags: choose("YouTube tags", base.tags, local.tags, saved.tags),
  };
  // Only public editable fields are reconciled. The caller never carries an approval through this result.
  return { fields, conflicts };
}

export const publicKit = z.strictObject({
  title: z.string().trim().max(editorialStorageLimits.title),
  description: z.string().trim().max(editorialStorageLimits.description),
  hashtags: z.array(z.string().max(editorialStorageLimits.hashtags)).max(editorialStorageLimits.hashtags),
  tags: z.array(z.string().trim().max(editorialStorageLimits.tags)).max(editorialStorageLimits.tags),
}).superRefine((kit, context) => {
  for (const finding of assessReleaseReadiness(kit).findings) {
    if (finding.severity !== "blocking") continue;
    context.addIssue({
      code: "custom",
      path: finding.itemIndex === undefined ? [finding.field] : [finding.field, finding.itemIndex],
      message: finding.message,
    });
  }
});
export type PublicKit = z.infer<typeof publicKit>;

export function initialEditorialDraft(kit: GeneratedKit): EditorialDraft {
  return editorialDraft.parse({
    schemaVersion: 1, revision: kit.id, approvedRevision: null,
    selectedTitle: kit.selectedTitle,
    titles: Object.fromEntries(kit.titles.map(title => [title.strategy, title.text])),
    description: kit.descriptionDoc.content.map(node => node.content.map(text => text.text).join("")).join("\n"),
    hashtags: kit.hashtags.join("\n"),
    tags: kit.tags.join("\n"),
  });
}

function normalizedMetadata(draft: ManualCopyFields): PublicKit {
  return {
    title: draft.title.trim(),
    description: draft.description.replace(/\r\n?/gu, "\n").trim(),
    hashtags: draft.hashtags.trim().split(/\s+/u).filter(Boolean),
    tags: draft.tags.split(/\r\n?|\n/u).map(tag => tag.trim()).filter(Boolean),
  };
}

function selectedMetadata(draft: EditorialDraft): PublicKit {
  return normalizedMetadata({ title: draft.titles[draft.selectedTitle], description: draft.description,
    hashtags: draft.hashtags, tags: draft.tags });
}

export function assessManualReadiness(draft: ManualCopyFields) {
  return assessReleaseReadiness(normalizedMetadata(draft));
}

export function manualCopyProjection(draft: ManualCopyFields) {
  return publicKit.safeParse(normalizedMetadata(draft));
}

export function assessEditorialReadiness(draft: EditorialDraft) {
  return assessReleaseReadiness(selectedMetadata(draft));
}

export function editorialProjection(draft: EditorialDraft) {
  return publicKit.safeParse(selectedMetadata(draft));
}

export function approvedPublicKit(value: unknown, expectedRevision: string): PublicKit | null {
  const parsed = editorialDraft.safeParse(value);
  if (parsed.success) {
    if (parsed.data.revision !== expectedRevision || parsed.data.approvedRevision !== expectedRevision) return null;
    const projection = editorialProjection(parsed.data);
    return projection.success ? projection.data : null;
  }
  const manual = manualCopyDraft.safeParse(value);
  if (!manual.success || manual.data.revision !== expectedRevision || manual.data.approvedRevision !== expectedRevision) return null;
  const projection = manualCopyProjection(manual.data);
  return projection.success ? projection.data : null;
}

export function serializePublicKit(kit: PublicKit): string {
  return [kit.title, kit.description, kit.hashtags.join(" "), kit.tags.length ? "YouTube tags: " + kit.tags.join(", ") : ""]
    .filter(Boolean).join("\n\n");
}
