import { z } from "zod";

const id = z.uuid();
const label = z.string().trim().min(1).max(64).regex(/^[\p{L}\p{N}][\p{L}\p{M}\p{N} ._-]*$/u);

// Exact adapter data, never a URL segment, endpoint, header, or provenance ID.
export const customUpstreamModelId = z.string().max(128)
  .regex(/^[a-zA-Z0-9][a-zA-Z0-9._:@+-]*(?:\/[a-zA-Z0-9][a-zA-Z0-9._:@+-]*)*$/u)
  .refine(value => value === value.trim());

const modelOption = z.strictObject({ id, label, upstreamId: customUpstreamModelId });
const models = z.array(modelOption).min(1).max(24).refine(entries =>
  new Set(entries.map(model => model.id)).size === entries.length &&
  new Set(entries.map(model => model.upstreamId)).size === entries.length);

export const customProviderPreferenceInput = z.strictObject({
  label, endpointId: id, endpointRevision: id, models,
});
const savedProvider = customProviderPreferenceInput.extend({ id, ownerId: id });
const accountSession = z.strictObject({ scope: z.literal("account"), id });

export const customProviderSelection = z.strictObject({
  kind: z.literal("custom"),
  providerId: id,
  modelId: id,
});

// The session must be derived from authenticated server state, not request JSON.
export function readOwnedCustomProvider(session: unknown, stored: unknown) {
  const account = accountSession.safeParse(session);
  const provider = savedProvider.safeParse(stored);
  return account.success && provider.success && provider.data.ownerId === account.data.id
    ? provider.data : undefined;
}

// Settings presentation only. Do not reuse this UI identity as a provider grant.
export function describeOwnedCustomProvider(session: unknown, stored: unknown) {
  const provider = readOwnedCustomProvider(session, stored);
  if (!provider) return undefined;
  const letters = provider.label.toUpperCase().match(/[A-Z0-9]/gu);
  return {
    kind: "custom" as const,
    selectionId: ("custom:" + provider.id) as `custom:${string}`,
    label: provider.label,
    mark: { kind: "monogram" as const, text: letters?.slice(0, 2).join("") ?? "CP" },
    models: provider.models.map(model => ({ id: model.id, label: model.label })),
  };
}
