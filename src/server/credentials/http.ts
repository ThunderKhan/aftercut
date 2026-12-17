import "server-only";

import { type NextRequest, NextResponse } from "next/server";
import type { z } from "zod";

import { sameOwnerOrigin, verifyPermanentOwner } from "@/server/auth/verified-owner";
import type { credentialFailure } from "@/services/credentials/contract";

import { getVaultConfig } from "./config";

export function vaultReply(body: unknown, status = 200) {
  return NextResponse.json(body, {
    status,
    headers: {
      "Cache-Control": "private, no-store, max-age=0",
      "Referrer-Policy": "no-referrer",
      "X-Content-Type-Options": "nosniff",
    },
  });
}

type Code = z.infer<typeof credentialFailure>["code"];
const codes: Record<Code, { status: number; message: string }> = {
  UNAUTHENTICATED: { status: 401, message: "Sign in to a verified account to use provider settings." },
  FORBIDDEN: { status: 403, message: "This provider setting is not available from here." },
  INVALID_REQUEST: { status: 400, message: "Check the provider, key format and current settings." },
  STALE_VERSION: { status: 409, message: "Settings or sign-in changed. Reload Settings and try again." },
  UNAVAILABLE: { status: 503, message: "The credential store is unavailable. Check your saved settings before repeating a change." },
  INTERNAL: { status: 500, message: "Provider settings are unavailable." },
};
export function vaultFailure(code: Code) {
  const { message, status } = codes[code];
  return vaultReply({ schemaVersion: 1, ok: false, code, message }, status);
}

export async function getVaultAccess(request: NextRequest) {
  const config = getVaultConfig();
  if (!config) return { state: "closed" } as const;
  if (!sameOwnerOrigin(request, config.auth)) return { state: "forbidden" } as const;
  const owner = await verifyPermanentOwner(request, config.auth);
  if (!owner) return { state: "unauthenticated" } as const;
  return { state: "authorized", config, owner } as const;
}
