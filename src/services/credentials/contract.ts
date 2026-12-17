import { z } from "zod";

// Recognized identities are not grants to store a key or dispatch a request.
export const credentialProvider = z.enum(["xai", "google", "openrouter", "groq", "openai", "anthropic", "nvidia", "custom"]);
export type CredentialProvider = z.infer<typeof credentialProvider>;

export const credentialExpectedVersion = z.int().min(1).max(2_147_483_646);
export const credentialKey = z.string().min(16).max(512).regex(/^[!-~]+$/u);
export const credentialAccountStamp = z.string().regex(/^[a-f0-9]{32}$/u);
const fingerprint = z.string().regex(/^[a-f0-9]{16}$/u);

export const credentialMeta = z.strictObject({
  provider: credentialProvider,
  status: z.enum(["configured", "disabled"]),
  fingerprint,
  version: credentialExpectedVersion,
  updatedAt: z.iso.datetime(),
});
export type CredentialMeta = z.infer<typeof credentialMeta>;

const ok = { schemaVersion: z.literal(1), ok: z.literal(true) };
export const credentialListResponse = z.strictObject({
  ...ok,
  configured: z.boolean(),
  accountStamp: credentialAccountStamp.nullable(),
  availableProviders: z.array(credentialProvider).max(8),
  credentials: z.array(credentialMeta).max(8),
  versions: z.partialRecord(credentialProvider, credentialExpectedVersion),
}).refine(value => value.configured ? value.accountStamp !== null :
  value.accountStamp === null && value.availableProviders.length === 0 && value.credentials.length === 0 &&
  Object.keys(value.versions).length === 0);
export const credentialWriteResponse = z.strictObject({ ...ok, credential: credentialMeta });
export const credentialRemoveResponse = z.strictObject(ok);
export const credentialFailure = z.strictObject({
  schemaVersion: z.literal(1),
  ok: z.literal(false),
  code: z.enum(["UNAUTHENTICATED", "FORBIDDEN", "INVALID_REQUEST", "STALE_VERSION", "UNAVAILABLE", "INTERNAL"]),
  message: z.string().min(1).max(256),
});

export const credentialSaveRequest = z.strictObject({
  schemaVersion: z.literal(1),
  accountStamp: credentialAccountStamp,
  expectedVersion: credentialExpectedVersion.nullable(),
  key: credentialKey,
});
export const credentialRemoveRequest = z.strictObject({
  schemaVersion: z.literal(1),
  accountStamp: credentialAccountStamp,
  expectedVersion: credentialExpectedVersion,
});
