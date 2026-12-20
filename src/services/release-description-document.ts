import { z } from "zod";

import { editorialStorageLimits } from "./editorial-kit";

// Storage/structure limits are independent of YouTube publication readiness.
export const descriptionDocumentLimits = {
  textUnits: editorialStorageLimits.description,
  exportedUnits: editorialStorageLimits.description,
  blocks: 256,
  inlinePerBlock: 128,
  inlineTotal: 512,
  hrefUnits: 2_048,
} as const;

function boundedArray<T extends z.ZodType>(item: T, limit: number) {
  // Check cardinality before validating each child, including rejected input.
  return z.custom<unknown[]>(value => Array.isArray(value) && value.length <= limit)
    .pipe(z.array(item));
}

const href = z.string().max(descriptionDocumentLimits.hrefUnits).refine(value => {
  if (!/^https?:\/\//u.test(value) || /[\s\\]/u.test(value)) return false;
  for (const character of value) {
    const unit = character.charCodeAt(0);
    if (unit < 0x20 || unit === 0x7f) return false;
  }
  try {
    const url = new URL(value);
    return Boolean(url.hostname) && !url.username && !url.password && /^https?:$/u.test(url.protocol);
  } catch {
    return false;
  }
});
const linkMark = z.strictObject({ type: z.literal("link"), attrs: z.strictObject({ href }) });
const text = z.strictObject({
  type: z.literal("text"),
  // Existing generated paragraphs may have inline newlines. They are data,
  // never markup, and the plain exporter canonicalizes newline sequences.
  text: z.string().min(1).max(descriptionDocumentLimits.textUnits).refine(value => !value.includes("\0")),
  marks: boundedArray(linkMark, 1).optional(),
});
const hardBreak = z.strictObject({ type: z.literal("hardBreak") });
const paragraph = z.strictObject({
  type: z.literal("paragraph"),
  content: boundedArray(z.discriminatedUnion("type", [text, hardBreak]), descriptionDocumentLimits.inlinePerBlock).optional(),
});
const documentShape = z.strictObject({ type: z.literal("doc"), content: boundedArray(paragraph, descriptionDocumentLimits.blocks) });

type DocumentShape = z.infer<typeof documentShape>;

function normalizeLineEndings(value: string) { return value.replace(/\r\n?/gu, "\n"); }

function flatten(document: DocumentShape) {
  return document.content.map(block => {
    let result = "";
    let label = "";
    let activeHref: string | undefined;
    function flushLink() {
      if (activeHref) result += label === activeHref ? label : `${label} (${activeHref})`;
      activeHref = undefined;
      label = "";
    }
    for (const node of block.content ?? []) {
      const nextHref = node.type === "text" ? node.marks?.[0]?.attrs.href : undefined;
      if (nextHref !== activeHref) flushLink();
      if (node.type === "hardBreak") result += "\n";
      else if (!nextHref) result += normalizeLineEndings(node.text);
      else {
        activeHref = nextHref;
        label += normalizeLineEndings(node.text);
      }
    }
    flushLink();
    return result;
  }).join("\n");
}

export const releaseDescriptionDocument = documentShape.refine(value => {
  let units = 0;
  let count = 0;
  for (const block of value.content) {
    for (const node of block.content ?? []) {
      count++;
      units += node.type === "text" ? node.text.length : 1;
      if (count > descriptionDocumentLimits.inlineTotal || units > descriptionDocumentLimits.textUnits) return false;
    }
  }
  return flatten(value).length <= descriptionDocumentLimits.exportedUnits;
}, { message: "Description exceeds the local document limit." });

export type ReleaseDescriptionDocument = z.infer<typeof releaseDescriptionDocument>;

/** Read older plain copy without changing its content or detecting links. */
export function readLegacyReleaseDescription(value: unknown): ReleaseDescriptionDocument | null {
  if (typeof value !== "string" || value.length > descriptionDocumentLimits.textUnits) return null;
  const normalized = normalizeLineEndings(value);
  const lines = normalized.split("\n");
  // Older copy is bounded by text length alone. Preserve even a very long
  // newline sequence as literal text rather than returning a truncated doc.
  const paragraphs = lines.length > descriptionDocumentLimits.blocks ? [normalized] : lines;
  const parsed = releaseDescriptionDocument.safeParse({ type: "doc", content: paragraphs.map(line => ({
    type: "paragraph", ...(line ? { content: [{ type: "text", text: line }] } : {}),
  })) });
  return parsed.success ? parsed.data : null;
}

/** Validate before converting to plain text. Never serializes HTML or fetches hrefs. */
export function serializeReleaseDescription(value: unknown): string | null {
  const parsed = releaseDescriptionDocument.safeParse(value);
  return parsed.success ? flatten(parsed.data) : null;
}
