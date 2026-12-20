import { type NextRequest, NextResponse } from "next/server";

import { getPreviewAuth } from "@/server/auth/config";
import { sameOwnerOrigin, verifyPermanentOwner } from "@/server/auth/verified-owner";
import { readBoundedJson } from "@/server/byok/json-body";
import { byokBudgetAvailable, getByokProfile, matchesByokKey, reserveByokAttempt } from "@/server/byok/profile";
import { callPreparedProviderOnce, prepareProviderAttempt } from "@/server/byok/provider-adapters";
import { readOwnedCredential } from "@/server/credentials/vault";
import { byokRequest, type ReadyAccess } from "@/services/generation/byok-quick";
import { exchangeRelease, type ReleaseResult } from "@/services/release-contract";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

type Failure = Extract<ReleaseResult, { ok: false }>;
const privacy = {
  "Cache-Control": "private, no-store, max-age=0",
  "Referrer-Policy": "no-referrer",
  "X-Content-Type-Options": "nosniff",
};
const clientBodyLimit = 2_048;

function reply(value: unknown, status = 200) {
  return NextResponse.json(value, { status, headers: privacy });
}

export async function GET(request: NextRequest) {
  const auth = getPreviewAuth();
  const closed = () => reply({ schemaVersion: 2, state: "closed" });
  if (!auth || !sameOwnerOrigin(request, auth)) return closed();
  const profile = await getByokProfile();
  if (!profile) return closed();

  const owner = await verifyPermanentOwner(request, auth, profile.ownerId);
  if (!owner) return reply({ schemaVersion: 2, state: "sign-in" });
  if (!await byokBudgetAvailable(profile)) return owner.apply(reply({ schemaVersion: 2, state: "spent" }));
  // Do not serialize the operator profile, owner id, key digests, or routing policy.
  return owner.apply(reply({
    schemaVersion: 2,
    state: "ready",
    profileRevision: profile.revision,
    selections: profile.grants.map(({ selection }) => selection).filter(pair => pair.provider !== "xai"),
  } satisfies ReadyAccess));
}

export async function POST(request: NextRequest) {
  const requestId = crypto.randomUUID();
  function failure(code: Failure["code"], message: string, status: number) {
    return reply({ schemaVersion: 1, ok: false, requestId, code, message, retryable: false } satisfies Failure, status);
  }

  const auth = getPreviewAuth();
  if (!auth || !sameOwnerOrigin(request, auth)) {
    return failure("UNAVAILABLE", "Live generation is unavailable from this address.", 403);
  }
  const profile = await getByokProfile();
  if (!profile) return failure("UNAVAILABLE", "Live generation is not configured.", 503);

  const owner = await verifyPermanentOwner(request, auth, profile.ownerId);
  if (!owner) return failure("UNAVAILABLE", "Sign in to the configured account before generating.", 403);

  const bodySignal = AbortSignal.any([request.signal, AbortSignal.timeout(4_000)]);
  const parsed = byokRequest.safeParse(await readBoundedJson(request, clientBodyLimit, bodySignal));
  if (!parsed.success) return owner.apply(failure("INVALID_REQUEST", "Check the topic, provider, key and consent.", 400));
  const { input, selection, credential, profileRevision } = parsed.data;
  const grant = profile.grants.find(row =>
    row.selection.provider === selection.provider && row.selection.model === selection.model);
  if (!grant || profile.revision !== profileRevision) {
    return owner.apply(failure("UNAVAILABLE", "This model isn’t authorized. Check account access again.", 409));
  }

  const attempt = prepareProviderAttempt(selection, input, grant);
  if (!attempt || request.signal.aborted) {
    return owner.apply(failure("INVALID_REQUEST", "Check the topic length and the current provider allowance.", 400));
  }
  const key = credential.source === "once" ? credential.key :
    (await readOwnedCredential(owner, selection.provider, credential.version, credential.accountStamp))?.key;
  // A saved key is never its own grant. Check it against this exact model,
  // provider and revised profile, just as for a single-request key.
  if (!key || key.length > 256 || input.topic.includes(key) ||
      (selection.provider === "groq" && !/^gsk_[A-Za-z0-9_-]{24,190}$/u.test(key)) ||
      !matchesByokKey(grant, key)) {
    return owner.apply(failure("INVALID_REQUEST", "Check the approved key and account. No provider request was made.", 409));
  }

  // Key retrieval and authorization can take time. Do not consume a reservation
  // after the operator removed or changed the grant while this form was open.
  if (request.signal.aborted || (await getByokProfile())?.revision !== profileRevision ||
      !(await reserveByokAttempt(profile))) {
    return owner.apply(failure("UNAVAILABLE", "The local allowance is unavailable. No provider request was made.", 429));
  }

  const remaining = Date.parse(profile.expiresAt) - Date.now();
  if (request.signal.aborted || remaining <= 0) {
    return owner.apply(failure("UNAVAILABLE", "The allowance was reserved, but expired or was interrupted before dispatch.", 409));
  }
  const signal = AbortSignal.any([request.signal, AbortSignal.timeout(Math.min(grant.deadlineMs, remaining))]);
  const received = await callPreparedProviderOnce(attempt, key, signal,
    async () => !signal.aborted && (await getByokProfile())?.revision === profileRevision);
  if (received.state === "unavailable") {
    const message = received.reason === "permission" ? "The key or model access was declined." :
      received.reason === "allowance" ? "The provider or local allowance is unavailable." :
        "The provider did not return a usable result.";
    return owner.apply(failure("UNAVAILABLE", message + " No automatic retry. Check your provider account.", 502));
  }
  if (received.state !== "valid" || received.adapter.provider !== selection.provider ||
      received.adapter.model !== selection.model) {
    return owner.apply(failure("INVALID_RESPONSE", "The real response did not pass release validation. Nothing was substituted for it.", 502));
  }

  // This is a newly created transient account draft, never a client-supplied
  // owner, guest project ID, or trusted saved revision from IndexedDB.
  const account = { scope: "account", id: owner.ownerId } as const;
  const projectId = crypto.randomUUID();
  const revision = crypto.randomUUID();
  const timestamp = new Date().toISOString();
  const result = await exchangeRelease({
    schemaVersion: 1,
    projectId,
    expectedRevision: revision,
    mode: "quick",
    input,
    selection,
  }, {
    session: account,
    project: { id: projectId, owner: account, revision, createdAt: timestamp, updatedAt: timestamp },
    requestId,
    contextId: crypto.randomUUID(),
    contextVersion: 1,
    kitId: crypto.randomUUID(),
    generationId: crypto.randomUUID(),
  }, async () => received.adapter);

  if (!result.ok) return owner.apply(failure("INVALID_RESPONSE", "The validated release could not be prepared.", 502));
  return owner.apply(reply(result));
}
