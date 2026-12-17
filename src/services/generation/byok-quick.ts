import { z } from "zod";

import { credentialAccountStamp, credentialExpectedVersion, credentialKey } from "@/services/credentials/contract";

import { providerSelection } from "./provider-catalog";

export const byokProvider = "groq";
export const byokModel = "openai/gpt-oss-20b";
export const byokTopicLength = 280;

const topic = z.string().trim().min(1).max(byokTopicLength).refine(value =>
  !/(?:[<>]|\b(?:https?:\/\/|www\.)|(?:gsk_|sk-|xai-|AIza|nvapi-|sb_secret_)[A-Za-z0-9_-]{12,})/iu.test(value) && !Array.from(value).some(character => character.charCodeAt(0) < 32 ||
    character.charCodeAt(0) === 127 || (character.length === 1 &&
      character.charCodeAt(0) >= 0xd800 && character.charCodeAt(0) <= 0xdfff)));

export const byokPublicInput = z.strictObject({
  topic,
  type: z.enum(["song", "film", "music-video", "trailer"]).optional(),
  language: z.enum(["en", "hi"]),
});

export type ByokPublicInput = z.infer<typeof byokPublicInput>;

const profileRevision = z.string().regex(/^[a-f0-9]{64}$/u);
const freeSelection = providerSelection.refine(row => row.provider !== "xai");

export const byokRequest = z.strictObject({
  schemaVersion: z.literal(2),
  profileRevision,
  consent: z.literal(true),
  input: byokPublicInput,
  selection: freeSelection,
  credential: z.discriminatedUnion("source", [
    z.strictObject({ source: z.literal("once"), key: credentialKey.max(256) }),
    z.strictObject({
      source: z.literal("saved"),
      version: credentialExpectedVersion,
      accountStamp: credentialAccountStamp,
    }),
  ]),
});

export const byokStatus = z.union([
  z.strictObject({ schemaVersion: z.literal(2), state: z.enum(["closed", "sign-in", "spent"]) }),
  z.strictObject({
    schemaVersion: z.literal(2),
    state: z.literal("ready"),
    profileRevision,
    selections: z.array(freeSelection).min(1).max(3),
  }),
]);
export type ReadyAccess = Extract<z.infer<typeof byokStatus>, { state: "ready" }>;
