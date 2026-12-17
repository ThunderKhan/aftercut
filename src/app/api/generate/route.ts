import { type NextRequest, NextResponse } from "next/server";

import { getPreviewAuth, type PreviewAuth } from "@/server/auth/config";
import { createPreviewSession } from "@/server/auth/session";
import { buildGroqBody, callGroqOnce } from "@/server/byok/groq";
import { readBoundedJson } from "@/server/byok/json-body";
import { byokBudgetAvailable, getByokProfile, matchesByokKey, reserveByokAttempt } from "@/server/byok/profile";
import { byokModel, byokProvider, byokRequest } from "@/services/generation/byok-quick";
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

function requestOrigin(request: NextRequest, config: PreviewAuth, isPost: boolean) {
  return request.nextUrl.origin === config.origin && !request.nextUrl.search &&
    request.headers.get("host") === new URL(config.origin).host &&
    request.headers.get("sec-fetch-site") === "same-origin" &&
    (!isPost || request.headers.get("origin") === config.origin);
}

async function verifyOwner(request: NextRequest, config: PreviewAuth, ownerId: string) {
  if (!request.cookies.getAll().some(({ name }) => /^aftercut-preview-auth(?:\.[0-9]+)?$/u.test(name))) return null;
  const session = createPreviewSession(request, config);
  try {
    const current = await session.client.auth.getSession();
    const token = current.data.session?.access_token;
    if (current.error || !token) return null;
    // Use a server-checked Auth user, not the cookie's cached user payload.
    const { error, data: { user } } = await session.client.auth.getUser(token);
    if (error || !user || user.id !== ownerId || user.is_anonymous !== false || !user.confirmed_at) return null;
    const signed = await session.client.auth.getClaims(token);
    const claims = signed.data?.claims;
    if (signed.error || claims?.sub !== user.id || claims.is_anonymous !== false ||
        claims.aud !== "authenticated" ||
        (claims.aal !== "aal2" && (claims.aal !== "aal1" || user.factors?.some(factor => factor.status === "verified")))) return null;
    return {
      ownerId: user.id,
      apply(response: NextResponse) {
        const withCookies = session.apply(response);
        withCookies.headers.set("Cache-Control", privacy["Cache-Control"]);
        return withCookies;
      },
    };
  } catch {
    return null;
  }
}

export async function GET(request: NextRequest) {
  const auth = getPreviewAuth();
  const closed = () => reply({ schemaVersion: 1, state: "closed" });
  if (!auth || !requestOrigin(request, auth, false)) return closed();
  const profile = await getByokProfile();
  if (!profile) return closed();

  const owner = await verifyOwner(request, auth, profile.ownerId);
  if (!owner) return reply({ schemaVersion: 1, state: "sign-in" });
  const state = await byokBudgetAvailable(profile) ? "ready" : "spent";
  return owner.apply(reply({ schemaVersion: 1, state }));
}

export async function POST(request: NextRequest) {
  const requestId = crypto.randomUUID();
  function failure(code: Failure["code"], message: string, status: number) {
    return reply({ schemaVersion: 1, ok: false, requestId, code, message, retryable: false } satisfies Failure, status);
  }

  const auth = getPreviewAuth();
  if (!auth || !requestOrigin(request, auth, true)) {
    return failure("UNAVAILABLE", "Live generation is unavailable from this address.", 403);
  }
  const profile = await getByokProfile();
  if (!profile) return failure("UNAVAILABLE", "Live generation is not configured.", 503);

  const owner = await verifyOwner(request, auth, profile.ownerId);
  if (!owner) return failure("UNAVAILABLE", "Sign in to the configured account before generating.", 403);

  const bodySignal = AbortSignal.any([request.signal, AbortSignal.timeout(4_000)]);
  const parsed = byokRequest.safeParse(await readBoundedJson(request, clientBodyLimit, bodySignal));
  if (!parsed.success || !matchesByokKey(profile, parsed.data.credential) ||
      /gsk_[A-Za-z0-9_-]{24,190}/u.test(parsed.data.input.topic)) {
    return owner.apply(failure("INVALID_REQUEST", "Check the topic, consent, and Groq key against the local provider configuration.", 400));
  }

  const body = buildGroqBody(parsed.data.input, profile);
  if (!body) return owner.apply(failure("INVALID_REQUEST", "This release topic exceeds the configured request budget. Shorten it.", 400));
  if (request.signal.aborted || !(await reserveByokAttempt(profile))) {
    return owner.apply(failure("UNAVAILABLE", "The local allowance is unavailable. No provider request was made.", 429));
  }

  const remaining = Date.parse(profile.expiresAt) - Date.now();
  if (request.signal.aborted || remaining <= 0) {
    return owner.apply(failure("UNAVAILABLE", "The allowance was reserved, but expired or was interrupted before dispatch.", 409));
  }
  const signal = AbortSignal.any([request.signal, AbortSignal.timeout(Math.min(profile.deadlineMs, remaining))]);
  const received = await callGroqOnce(body, parsed.data.credential, profile, signal);
  if (received.state === "unavailable") {
    const message = received.reason === "permission" ? "Groq declined this key or model access." :
      received.reason === "allowance" ? "Groq reported a rate or quota limit." :
        "Groq did not return a usable result.";
    return owner.apply(failure("UNAVAILABLE", message + " This attempt won’t be retried. Check your provider account.", 502));
  }
  if (received.state !== "valid") {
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
    input: parsed.data.input,
    selection: { provider: byokProvider, model: byokModel },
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
