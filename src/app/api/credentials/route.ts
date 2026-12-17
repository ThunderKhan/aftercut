import type { NextRequest } from "next/server";

import { getVaultAccess, vaultFailure, vaultReply } from "@/server/credentials/http";
import { listOwnedCredentials } from "@/server/credentials/vault";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function GET(request: NextRequest) {
  const access = await getVaultAccess(request);
  if (access.state === "closed") return vaultReply({
    schemaVersion: 1, ok: true, configured: false, accountStamp: null,
    availableProviders: [], credentials: [], versions: {},
  });
  if (access.state === "forbidden") return vaultFailure("FORBIDDEN");
  if (access.state === "unauthenticated") return vaultFailure("UNAUTHENTICATED");

  const { config, owner } = access;
  const result = await listOwnedCredentials(owner, config);
  return owner.apply(result.state === "ok" ? vaultReply(result.value) : vaultFailure("UNAVAILABLE"));
}
