import "server-only";

import { exchangeRelease, type ReleaseResult } from "@/services/release-contract";

/**
 * Server boundary for local development. This entry point cannot take an
 * adapter, credentials, an endpoint, or a client-controlled activation flag.
 * It preserves v1 validation before returning a non-retryable refusal.
 */
export async function exchangeLocalRelease(
  payload: unknown,
  state: Parameters<typeof exchangeRelease>[1],
): Promise<Extract<ReleaseResult, { ok: false }>> {
  const result = await exchangeRelease(payload, state, async () => {
    // The shared exchange handles all adapter failures as typed responses.
    throw new Error("No inference adapter in local mode");
  });

  // Do not leak a kit even if the shared exchange later gains cache handling.
  if (result.ok || result.code === "UNAVAILABLE") {
    return {
      schemaVersion: 1,
      ok: false,
      requestId: result.requestId,
      code: "UNAVAILABLE",
      message: "Live generation is disabled in local mode.",
      retryable: false,
    };
  }
  return result;
}
