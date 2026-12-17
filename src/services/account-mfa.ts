import { z } from "zod";

const intent = z.string().regex(/^[A-Za-z0-9_-]{43}$/u);
const v = z.literal(1);
export const totpCode = z.string().regex(/^[0-9]{6}$/u);
export const mfaSetupKey = z.string().regex(/^[A-Z2-7]{16,128}$/u);
export const mfaRequest = z.discriminatedUnion("action", [
  z.strictObject({ schemaVersion: v, action: z.literal("enroll"), intent }),
  z.strictObject({ schemaVersion: v, action: z.literal("verify"), intent, code: totpCode }),
]);

export const mfaPanel = z.union([
  z.strictObject({
    schemaVersion: v, state: z.enum(["closed", "sign-in", "complete", "unsupported", "fresh-sign-in"]),
  }),
  z.strictObject({
    schemaVersion: v, state: z.enum(["enroll", "verify", "pending"]),
    intent, expiresAt: z.int().positive(),
  }),
  z.strictObject({
    schemaVersion: v, state: z.literal("setup"),
    intent, expiresAt: z.int().positive(), setupKey: mfaSetupKey,
  }),
  z.strictObject({
    schemaVersion: v, state: z.literal("error"),
    code: z.enum(["invalid", "stale", "busy", "wait", "unverified"]),
  }),
]);
export type MfaPanel = z.infer<typeof mfaPanel>;
