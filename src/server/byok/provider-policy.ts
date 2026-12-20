import "server-only";

import { z } from "zod";

import { providerSelection, reviewedOpenRouterRoute } from "@/services/generation/provider-catalog";

export const providerLimits = {
  keyFingerprint: z.string().regex(/^[a-f0-9]{64}$/u),
  maxProviderBytes: z.int().min(1).max(8_192),
  maxPromptTokens: z.int().min(1).max(6_144),
  maxCompletionTokens: z.int().min(1).max(2_048),
  maxCombinedTokens: z.int().min(1).max(8_000),
  maxResponseBytes: z.int().min(1).max(65_536),
  deadlineMs: z.int().min(1_000).max(15_000),
};

export const providerGrant = z.strictObject({
  selection: providerSelection,
  costPolicy: z.literal("verified-no-charge"),
  ...providerLimits,
  openRouter: z.strictObject({
    sharedFreeRoutingOnly: z.literal(true),
    // Operator attestation for this key: the All other models privacy scope
    // is ZDR only, not the self-serve Allow Safety Retention default.
    strictZdrOnly: z.literal(true),
    endpoint: z.literal(reviewedOpenRouterRoute.endpoint),
    reportedProvider: z.literal(reviewedOpenRouterRoute.reportedProvider),
  }).optional(),
}).refine(policy => policy.maxPromptTokens + policy.maxCompletionTokens <= policy.maxCombinedTokens)
  .refine(policy => {
    // This rollout cannot dispatch paid models, even with a valid key.
    if (policy.selection.provider === "xai") return false;
    return policy.selection.provider === "openrouter" ? policy.openRouter?.sharedFreeRoutingOnly === true :
      policy.openRouter === undefined;
  });

export const qualification = providerGrant.safeExtend({ expiresAt: z.iso.datetime() });

/** Issued by the server's verified-owner and deployment policy boundary, not parsed from a user form. */
export type QualifiedProviderPolicy = Readonly<z.infer<typeof qualification>>;
