import { z } from "zod";

export const byokProvider = "groq";
export const byokModel = "openai/gpt-oss-20b";
export const byokTopicLength = 280;

const topic = z.string().trim().min(1).max(byokTopicLength).refine(value =>
  !/[<>]/u.test(value) && !Array.from(value).some(character => character.charCodeAt(0) < 32 ||
    character.charCodeAt(0) === 127 || (character.length === 1 &&
      character.charCodeAt(0) >= 0xd800 && character.charCodeAt(0) <= 0xdfff)));

export const byokPublicInput = z.strictObject({
  topic,
  type: z.enum(["song", "film", "music-video", "trailer"]).optional(),
  language: z.enum(["en", "hi"]),
});

export type ByokPublicInput = z.infer<typeof byokPublicInput>;

export const byokRequest = z.strictObject({
  schemaVersion: z.literal(1),
  consent: z.literal(true),
  input: byokPublicInput,
  credential: z.string().regex(/^gsk_[A-Za-z0-9_-]{24,190}$/u),
});

export const byokStatus = z.strictObject({
  schemaVersion: z.literal(1),
  state: z.enum(["closed", "sign-in", "ready", "spent"]),
});
