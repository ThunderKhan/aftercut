import { z } from "zod";

export const ordinaryReadinessReason = z.enum([
  "approval-required", "approval-expired", "approval-invalid", "key-mismatch", "key-unavailable",
  "catalog-refused", "catalog-rate-limited", "catalog-timeout", "catalog-unavailable",
  "model-not-verified", "check-cooldown", "check-timeout",
]);
export type OrdinaryReadinessReason = z.infer<typeof ordinaryReadinessReason>;
export type OrdinaryReadinessIssue = OrdinaryReadinessReason | "stale" | "check-unavailable";

// Never surface upstream bodies or identifiers in browser-facing diagnostics.
export const ordinaryReadinessMessages: Record<OrdinaryReadinessIssue, string> = {
  "approval-required": "This exact model has no active approval. Saving a key does not approve a model.",
  "approval-expired": "Approval for this model expired.",
  "approval-invalid": "Approval for this model is not configured correctly.",
  "key-mismatch": "The saved key doesn’t match the current approval for this model.",
  "key-unavailable": "The saved key couldn’t be read.",
  "catalog-refused": "The provider refused the model access check.",
  "catalog-rate-limited": "The provider is limiting model access checks.",
  "catalog-timeout": "The provider did not finish its model access check in time.",
  "catalog-unavailable": "The provider’s model list could not be checked.",
  "model-not-verified": "The provider did not verify this exact model.",
  "check-cooldown": "A model access check was recently started. Try again shortly.",
  "check-timeout": "The model access check didn’t finish in time.",
  stale: "The saved key or check changed. Check model access again.",
  "check-unavailable": "Couldn’t check saved model access.",
};
