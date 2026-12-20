import "server-only";

import { z } from "zod";
import type { NextRequest } from "next/server";
import { previewOrigin } from "./config";
import { authJson, authNoStore, authUnavailable } from "./http";
import { normalizePreparedStudioAvatar, readStudioAvatarPng, type NormalizedStudioAvatar } from "./normalize-studio-avatar";

const uuid = z.uuid();
type Account = Readonly<{ ownerId: string; sessionId: string }>;
type MutationResult = { state: "committed"; revision: string } | { state: "stale" | "unknown" };

// The durable adapter must atomically check revision/session and reserve a
// new immutable object, publish its pointer only after confirmed upload, and
// retain uncertain operations for reconciliation. Revocation commits a
// tombstone before scheduling exact retired-object deletion.
export type PrivateStudioAvatarStore = {
  readActive(account: Account, signal: AbortSignal): Promise<{ bytes: Uint8Array | null; revision: string | null }>;
  replace(account: Account, revision: string | null, avatar: NormalizedStudioAvatar, signal: AbortSignal): Promise<MutationResult>;
  revoke(account: Account, revision: string | null, signal: AbortSignal): Promise<MutationResult>;
};

type AvatarDependencies = Readonly<{
  // Revalidates current, Studio-only Supabase identity and signed session id.
  authorize(request: NextRequest): Promise<Account | null>;
  store: PrivateStudioAvatarStore;
}>;

export function privateAvatarObjectKey(ownerId: string, objectId: string) {
  if (!uuid.safeParse(ownerId).success || !uuid.safeParse(objectId).success) return null;
  return ownerId.toLowerCase() + "/" + objectId.toLowerCase() + ".png";
}

function expectedRevision(request: NextRequest) {
  const header = request.headers.get("if-match");
  if (header === '"none"') return null;
  const revision = header?.match(/^"([0-9a-f-]{36})"$/u)?.[1];
  return uuid.safeParse(revision).success ? revision : undefined;
}

const privateHeaders = {
  "Cache-Control": authNoStore,
  "Content-Security-Policy": "default-src 'none'; sandbox",
  "Cross-Origin-Resource-Policy": "same-origin",
  "Referrer-Policy": "no-referrer",
  "X-Content-Type-Options": "nosniff",
  "X-Robots-Tag": "noindex, nofollow",
};

type Handler = (request: NextRequest) => Promise<Response>;

export function createPrivateStudioAvatarHandlers(deps?: AvatarDependencies): Record<"GET" | "PUT" | "DELETE", Handler> {
  const protect = (action: (request: NextRequest, account: Account, signal: AbortSignal,
    store: PrivateStudioAvatarStore) => Promise<Response>): Handler => async request => {
    const origin = request.headers.get("origin");
    if (!deps || request.nextUrl.origin !== previewOrigin || request.nextUrl.pathname !== "/api/studio/avatar" ||
        request.nextUrl.search || request.headers.get("host") !== new URL(previewOrigin).host ||
        request.headers.get("sec-fetch-site") !== "same-origin" ||
        (request.method === "GET" ? origin !== null && origin !== previewOrigin : origin !== previewOrigin)) return authUnavailable();
    const signal = AbortSignal.any([request.signal, AbortSignal.timeout(8_000)]);
    try {
      if (signal.aborted) return authUnavailable();
      const account = await deps.authorize(request);
      if (!account || !privateAvatarObjectKey(account.ownerId, account.sessionId) || signal.aborted) return authUnavailable();
      return await action(request, account, signal, deps.store);
    } catch {
      return authJson({ state: "unavailable" }, 503);
    }
  };
  return {
    GET: protect(async (_request, account, signal, store) => {
      const active = await store.readActive(account, signal);
      if ((active.revision !== null && !uuid.safeParse(active.revision).success) || signal.aborted) return authUnavailable();
      const etag = '"' + (active.revision ?? "none") + '"';
      if (!active.bytes) return new Response(null, { status: 404, headers: { ...privateHeaders, ETag: etag } });
      if (!active.revision) return authUnavailable();
      const clean = await normalizePreparedStudioAvatar(active.bytes, signal);
      if (!clean) return authUnavailable();
      return new Response(clean.bytes, { headers: { ...privateHeaders, ETag: etag, "Content-Type": "image/png" } });
    }),
    PUT: protect(async (request, account, signal, store) => {
      const expected = expectedRevision(request);
      if (expected === undefined) return authJson({ state: "stale" }, 428);
      const bytes = await readStudioAvatarPng(request, signal);
      const clean = bytes && await normalizePreparedStudioAvatar(bytes, signal);
      if (!clean || signal.aborted) return authJson({ state: "invalid-image" }, 422);
      return mutationResponse(await store.replace(account, expected, clean, signal));
    }),
    DELETE: protect(async (request, account, signal, store) => {
      const expected = expectedRevision(request);
      if (expected === undefined) return authJson({ state: "stale" }, 428);
      if (request.body || signal.aborted) return authJson({ state: "unavailable" }, 400);
      return mutationResponse(await store.revoke(account, expected, signal));
    }),
  };
}

function mutationResponse(result: MutationResult) {
  if (result.state === "committed" && uuid.safeParse(result.revision).success) return authJson(result);
  if (result.state === "stale") return authJson({ state: "stale" }, 409);
  // An ambiguous commit might have succeeded. Never assume success or retry.
  return authJson({ state: "unconfirmed" }, 503);
}
