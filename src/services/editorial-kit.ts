import { z } from "zod";

import type { ReleaseResult } from "@/services/release-contract";

export type GeneratedKit = Extract<ReleaseResult, { ok: true }>["kit"];

const strategies = ["cinematic", "emotional", "curiosity", "discovery", "minimalist"] as const;
const strategy = z.enum(strategies);
const revision = z.uuid();
const titleDraft = z.string().max(500);

export const editorialDraft = z.strictObject({
  schemaVersion: z.literal(1),
  revision,
  approvedRevision: revision.nullable(),
  selectedTitle: strategy,
  titles: z.record(strategy, titleDraft),
  description: z.string().max(12_000),
  hashtags: z.string().max(2_000),
  tags: z.string().max(2_000),
}).refine(draft => draft.approvedRevision === null || draft.approvedRevision === draft.revision);

export type EditorialDraft = z.infer<typeof editorialDraft>;
export type EditorialFields = Omit<EditorialDraft, "schemaVersion" | "revision" | "approvedRevision">;

const plainText = z.string().refine(text => !/[<>\p{Cs}]/u.test(text));
export const publicKit = z.strictObject({
  title: plainText.pipe(z.string().trim().min(1).max(100).regex(/^[^\r\n]+$/u)),
  description: plainText.pipe(z.string().trim().min(1).max(5000)),
  hashtags: z.array(plainText.pipe(z.string().regex(/^#[^#\s]+$/u))).max(60),
  tags: z.array(plainText.pipe(z.string().trim().min(1).max(100).regex(/^[^#\r\n]+$/u)))
    .refine(tags => tags.map(tag => tag.includes(" ") ? '"' + tag + '"' : tag).join(",").length <= 500),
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

export function editorialProjection(draft: EditorialDraft) {
  return publicKit.safeParse({
    title: draft.titles[draft.selectedTitle],
    description: draft.description.replace(/\r\n?/gu, "\n"),
    hashtags: draft.hashtags.trim().split(/\s+/u).filter(Boolean),
    tags: draft.tags.split(/\r\n?|\n/u).map(tag => tag.trim()).filter(Boolean),
  });
}

export function approvedPublicKit(value: unknown, expectedRevision: string): PublicKit | null {
  const parsed = editorialDraft.safeParse(value);
  if (!parsed.success || parsed.data.revision !== expectedRevision || parsed.data.approvedRevision !== expectedRevision) return null;
  const projection = editorialProjection(parsed.data);
  return projection.success ? projection.data : null;
}

export function serializePublicKit(kit: PublicKit): string {
  return [kit.title, kit.description, kit.hashtags.join(" "), kit.tags.length ? "YouTube tags: " + kit.tags.join(", ") : ""]
    .filter(Boolean).join("\n\n");
}
