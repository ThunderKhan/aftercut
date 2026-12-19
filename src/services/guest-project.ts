import { z } from "zod";

import { artworkMetadata } from "@/services/artwork";
import { sampleLanguageInput } from "@/services/generation/sample-language";
import { privateTextBytes, privateTextSource, privateTextSourceLimit, privateTextTotalByteLimit } from "@/services/private-text";
import { project } from "@/services/release-contract";
import { savedReleaseContext } from "@/services/release-context";

export const guestTopicLimit = 160;
export const guestProjectId = z.uuid();
export const guestProjectFormats = [
  ["song", "Song"],
  ["film", "Film"],
  ["music-video", "Music video"],
  ["trailer", "Trailer"],
] as const;

export const guestTopic = z.string().trim().min(1, "Enter a release topic.").max(guestTopicLimit, "Use 160 characters or fewer.");
export const guestProjectDraft = z.strictObject({
  topic: guestTopic,
  type: project.shape.type,
  language: sampleLanguageInput,
});
export const guestProject = project.extend({
  topic: guestTopic,
  releaseContext: savedReleaseContext.optional(),
  textSources: z.array(privateTextSource).max(privateTextSourceLimit).refine((sources) =>
    new Set(sources.map(({ id }) => id)).size === sources.length &&
    privateTextBytes(sources) <= privateTextTotalByteLimit).optional(),
  artwork: artworkMetadata.optional(),
  owner: z.strictObject({ scope: z.literal("guest"), id: guestProjectId }),
});
export type GuestProject = z.infer<typeof guestProject>;

export function guestFormatLabel(type: GuestProject["type"]) {
  return guestProjectFormats.find(([value]) => value === type)?.[1] ?? "No format selected";
}
