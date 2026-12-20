import { z } from "zod";

import { namedModels } from "@/services/generation/provider-catalog";
import { credentialAccountStamp, credentialExpectedVersion } from "./contract";

export const ordinaryProvider = z.enum(["groq", "google", "openrouter"]);
export type OrdinaryProvider = z.infer<typeof ordinaryProvider>;

export const ordinarySelection = z.discriminatedUnion("provider", [
  z.strictObject({ provider: z.literal("groq"), model: z.literal(namedModels.groq.id) }),
  z.strictObject({ provider: z.literal("google"), model: z.literal(namedModels.google.id) }),
  z.strictObject({ provider: z.literal("openrouter"), model: z.literal(namedModels.openrouter.id) }),
]);
export type OrdinarySelection = z.infer<typeof ordinarySelection>;

export const ordinaryPairs: readonly OrdinarySelection[] = [
  { provider: "groq", model: namedModels.groq.id },
  { provider: "google", model: namedModels.google.id },
  { provider: "openrouter", model: namedModels.openrouter.id },
];
const credential = z.strictObject({
  provider: ordinaryProvider, version: credentialExpectedVersion, status: z.enum(["stored-not-verified", "not-stored"]),
});
export const ordinaryStatus = z.strictObject({
  schemaVersion: z.literal(1), ok: z.literal(true), accountStamp: credentialAccountStamp,
  availableProviders: z.array(ordinaryProvider).max(3), credentials: z.array(credential).max(3),
});
export const ordinaryGrant = z.strictObject({
  schemaVersion: z.literal(1), ok: z.literal(true), version: credentialExpectedVersion, selection: ordinarySelection,
  revision: z.string().regex(/^[a-f0-9]{64}$/u),
});
