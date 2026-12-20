import type { OrdinaryReadinessIssue } from "./ordinary-readiness";

const issueCopy = {
  "approval-required": { text: "Access needs approval from the Studio owner.", settings: true },
  "approval-expired": { text: "Connection expired. Ask the Studio owner to renew access.", settings: true },
  "approval-invalid": { text: "The route approval does not match this setup." },
  "key-mismatch": { text: "The saved key does not match the approved key.", settings: true },
  "key-unavailable": { text: "Could not read the saved key.", settings: true },
  "catalog-refused": { text: "The provider refused the model check." },
  "catalog-rate-limited": { text: "The provider rate-limited the model check.", retry: true },
  "catalog-timeout": { text: "The provider check timed out.", retry: true },
  "catalog-unavailable": { text: "Could not complete the provider check.", retry: true },
  "model-not-verified": { text: "The provider did not verify this exact model." },
  "check-cooldown": { text: "Wait before checking again.", retry: true },
  "check-timeout": { text: "The model check did not finish.", retry: true },
  "check-unavailable": { text: "Could not check this saved model.", retry: true },
  stale: { text: "The key or session changed during the check.", retry: true },
} satisfies Record<OrdinaryReadinessIssue, { text: string; settings?: true; retry?: true }>;

export function describeReadinessIssue(reason: string | undefined): { text: string; settings?: true; retry?: true } | undefined {
  if (!reason || !Object.hasOwn(issueCopy, reason)) return;
  return issueCopy[reason as keyof typeof issueCopy];
}
