import "server-only";

import { createHash, timingSafeEqual } from "node:crypto";
import { type NextRequest, NextResponse } from "next/server";
import type { z } from "zod";

import { getPreviewAuth } from "@/server/auth/config";
import { requestOwnerDataBearer, sameOwnerOrigin, verifyPermanentOwner, type VerifiedVaultOwner } from "@/server/auth/verified-owner";
import { accountProjectStamp, type accountProjectError } from "@/services/account-projects";

type Code = z.infer<typeof accountProjectError>["code"];
const errors: Record<Code, { status: number; message: string }> = {
  UNAVAILABLE: { status: 503, message: "Account project storage is unavailable. Check your project list before repeating a change." },
  UNAUTHENTICATED: { status: 401, message: "Sign in and verify your second factor to open saved projects." },
  FORBIDDEN: { status: 403, message: "Account project storage is not available from here." },
  INVALID_REQUEST: { status: 400, message: "Check the project details and account session." },
  NOT_FOUND: { status: 404, message: "This account project could not be opened." },
  STALE: { status: 409, message: "The account or draft changed. Reopen it before saving." },
  IMPORT_CONFLICT: { status: 409, message: "This source already has a different saved copy. Both drafts are unchanged." },
};

export function projectReply(value: unknown, status = 200) {
  return NextResponse.json(value, { status, headers: {
    "Cache-Control": "private, no-store, max-age=0",
    "Referrer-Policy": "no-referrer",
    "X-Content-Type-Options": "nosniff",
  } });
}

export function projectFailure(code: Code) {
  const { message, status } = errors[code];
  return projectReply({ schemaVersion: 1, ok: false, code, message }, status);
}

export function projectSessionStamp(owner: VerifiedVaultOwner) {
  // This detects a stale browser session; it never authenticates or authorizes
  // access. The separately verified bearer JWT is the actual authority.
  return createHash("sha256").update(JSON.stringify([
    "aftercut-project-session-v1", owner.supabaseUrl, owner.authSessionId, owner.ownerId,
  ])).digest("hex").slice(0, 32);
}

export function sameProjectSession(owner: VerifiedVaultOwner, supplied: string) {
  return accountProjectStamp.safeParse(supplied).success &&
    timingSafeEqual(Buffer.from(projectSessionStamp(owner), "hex"), Buffer.from(supplied, "hex"));
}

export async function getProjectAccess(request: NextRequest) {
  if (process.env.NODE_ENV !== "development" || process.env.AFTERCUT_ACCOUNT_PROJECTS_PREVIEW !== "owner-local-v1" ||
      process.env.AFTERCUT_BYOK_BOUND_PID !== String(process.pid)) return { state: "closed" } as const;
  const config = getPreviewAuth();
  if (!config) return { state: "closed" } as const;
  if (!sameOwnerOrigin(request, config)) return { state: "forbidden" } as const;
  const owner = await verifyPermanentOwner(request, config);
  if (!owner || !requestOwnerDataBearer(owner)) return { state: "unauthenticated" } as const;
  const importAvailable = process.env.AFTERCUT_GUEST_IMPORT_PREVIEW === "reviewed-copy-v1";
  return { state: "allowed", owner, config, importAvailable } as const;
}
