import { type NextRequest, NextResponse } from "next/server";
import { z } from "zod";

import { getPreviewAuth } from "@/server/auth/config";
import { sameOwnerOrigin, verifyPermanentOwner } from "@/server/auth/verified-owner";
import { readBoundedJson } from "@/server/byok/json-body";
import { getByokProfile, matchesByokKey, profileFresh } from "@/server/byok/profile";
import { discoverOpenRouterFreeCandidates } from "@/server/byok/openrouter-free-catalog";
import { publishedFreeCandidates, readPublishedFreeManifest } from "@/server/byok/published-free-manifest";
import { catalogListsQualifiedModel, readGroqOrGeminiModelIds } from "@/server/byok/model-catalog";
import { readOwnedCredential } from "@/server/credentials/vault";
import { credentialAccountStamp, credentialExpectedVersion } from "@/services/credentials/contract";
import { providerSelection } from "@/services/generation/provider-catalog";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const body = z.strictObject({
  profileRevision: z.string().regex(/^[a-f0-9]{64}$/u),
  selection: providerSelection,
  version: credentialExpectedVersion,
  accountStamp: credentialAccountStamp,
});
const nextRefresh = new Map<string, number>();
const privacy = { "Cache-Control": "private, no-store", "Referrer-Policy": "no-referrer" };
function reply(state: "listed" | "unavailable", status = 200, candidates: readonly string[] | null = null) {
  return NextResponse.json({ schemaVersion: 1, state, candidates }, { status, headers: privacy });
}
function reserveRefresh(owner: string, provider: string) {
  const now = Date.now();
  for (const [key, expiry] of nextRefresh) if (expiry <= now) nextRefresh.delete(key);
  const key = owner + ":" + provider;
  if (nextRefresh.has(key) || nextRefresh.size >= 64) return false;
  nextRefresh.set(key, now + 10_000);
  return true;
}

export async function POST(request: NextRequest) {
  const auth = getPreviewAuth();
  if (!auth || !sameOwnerOrigin(request, auth)) return reply("unavailable", 403);
  const profile = await getByokProfile();
  if (!profile || !profileFresh(profile)) return reply("unavailable", 403);
  const owner = await verifyPermanentOwner(request, auth, profile.ownerId);
  if (!owner) return reply("unavailable", 403);
  const parsed = body.safeParse(await readBoundedJson(
    request, 1024, AbortSignal.any([request.signal, AbortSignal.timeout(2000)]),
  ));
  if (!parsed.success) return owner.apply(reply("unavailable", 400));
  const { selection, version, accountStamp, profileRevision } = parsed.data;
  if (selection.provider === "xai" || profile.revision !== profileRevision) return owner.apply(reply("unavailable", 409));
  const grant = profile.grants.find(row => row.selection.provider === selection.provider && row.selection.model === selection.model);
  if (!grant || !reserveRefresh(owner.ownerId, selection.provider)) return owner.apply(reply("unavailable", 409));
  const stored = await readOwnedCredential(owner, selection.provider, version, accountStamp);
  if (!stored || !matchesByokKey(grant, stored.key) || !profileFresh(profile) || request.signal.aborted ||
      (await getByokProfile())?.revision !== profileRevision) return owner.apply(reply("unavailable", 409));
  const provider = selection.provider;
  const [listed, candidates] = provider === "openrouter" ? await Promise.all([
    catalogListsQualifiedModel({
      provider: selection.provider, model: selection.model, key: stored.key,
      ...(grant.openRouter ? { endpoint: grant.openRouter.endpoint } : {}),
    }, request.signal),
    discoverOpenRouterFreeCandidates(stored.key, request.signal),
  ]) : await (async () => {
    const ids = await readGroqOrGeminiModelIds(provider, stored.key, request.signal);
    if (!ids) return [false, null] as const;
    const manifest = await readPublishedFreeManifest();
    return [ids.includes(selection.model), publishedFreeCandidates(manifest, provider, ids)] as const;
  })();
  const unchanged = !request.signal.aborted && profileFresh(profile) && (await getByokProfile())?.revision === profileRevision;
  return owner.apply(reply(listed && unchanged ? "listed" : "unavailable", 200, unchanged ? candidates : null));
}
