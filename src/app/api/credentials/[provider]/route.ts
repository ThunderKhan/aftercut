import type { NextRequest } from "next/server";

import { readBoundedJson } from "@/server/byok/json-body";
import { getVaultAccess, vaultFailure, vaultReply } from "@/server/credentials/http";
import { matchesCredentialAccount, removeOwnedCredential, saveOwnedCredential } from "@/server/credentials/vault";
import {
  credentialProvider, credentialRemoveRequest, credentialSaveRequest,
} from "@/services/credentials/contract";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

type RouteContext = { params: Promise<{ provider: string }> };

function requestBody(request: NextRequest) {
  return readBoundedJson(request, 1_536, AbortSignal.any([request.signal, AbortSignal.timeout(4_000)]));
}

export async function PUT(request: NextRequest, context: RouteContext) {
  const access = await authorized(request);
  if (!access.ok) return access.response;
  const { owner, config } = access;
  const provider = credentialProvider.safeParse((await context.params).provider);
  if (!provider.success || !config.providers.includes(provider.data)) return owner.apply(vaultFailure("FORBIDDEN"));
  const input = credentialSaveRequest.safeParse(await requestBody(request));
  if (!input.success) return owner.apply(vaultFailure("INVALID_REQUEST"));
  if (!matchesCredentialAccount(owner, config, input.data.accountStamp)) return owner.apply(vaultFailure("STALE_VERSION"));

  const result = await saveOwnedCredential(owner, config, provider.data, input.data.key, input.data.expectedVersion);
  if (result.state !== "ok") return owner.apply(vaultFailure(result.state === "stale" ? "STALE_VERSION" : "UNAVAILABLE"));
  return owner.apply(vaultReply({ schemaVersion: 1, ok: true, credential: result.value }));
}

export async function DELETE(request: NextRequest, context: RouteContext) {
  const access = await authorized(request);
  if (!access.ok) return access.response;
  const { owner, config } = access;
  const provider = credentialProvider.safeParse((await context.params).provider);
  if (!provider.success || provider.data === "custom") return owner.apply(vaultFailure("FORBIDDEN"));
  const input = credentialRemoveRequest.safeParse(await requestBody(request));
  if (!input.success) return owner.apply(vaultFailure("INVALID_REQUEST"));
  if (!matchesCredentialAccount(owner, config, input.data.accountStamp)) return owner.apply(vaultFailure("STALE_VERSION"));

  const result = await removeOwnedCredential(owner, config, provider.data, input.data.expectedVersion);
  if (result.state !== "ok") return owner.apply(vaultFailure(result.state === "stale" ? "STALE_VERSION" : "UNAVAILABLE"));
  return owner.apply(vaultReply({ schemaVersion: 1, ok: true }));
}

async function authorized(request: NextRequest) {
  const access = await getVaultAccess(request);
  if (access.state === "closed") return { ok: false, response: vaultFailure("UNAVAILABLE") } as const;
  if (access.state === "forbidden") return { ok: false, response: vaultFailure("FORBIDDEN") } as const;
  if (access.state === "unauthenticated") return { ok: false, response: vaultFailure("UNAUTHENTICATED") } as const;
  return { ok: true, owner: access.owner, config: access.config } as const;
}
