import { serializePublicKit, type PublicKit } from "@/services/editorial-kit";

export type PublicCopyField = keyof PublicKit | "kit";

export const publicCopyFieldNames: Readonly<Record<PublicCopyField, string>> = {
  title: "title", description: "description", hashtags: "hashtags", tags: "YouTube tags", kit: "public kit",
};

// The caller must supply the current approved public projection. No draft,
// unselected title, source, or account data enters clipboard formatting.
export function publicCopyText(kit: PublicKit, field: PublicCopyField): string {
  switch (field) {
    case "kit": return serializePublicKit(kit);
    case "hashtags": return kit.hashtags.join(" ");
    case "tags": return kit.tags.join(", ");
    default: return kit[field];
  }
}
