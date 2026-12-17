import "server-only";

import { type NextRequest, NextResponse } from "next/server";

import { type PreviewAuth } from "./config";

export const loginNotices = {
  unavailable: "Account sign-in is unavailable. Your browser drafts are still here.",
  "email-requested": "If this is the configured preview address, check your inbox for a sign-in link.",
  "email-failed": "The link could not be requested. You can still continue as a guest.",
  "sign-in-failed": "Sign-in did not complete. You can try again or continue as a guest.",
  "signed-out": "Signed out of this browser. Your local drafts are unchanged.",
  "sign-out-unconfirmed": "Signed out of this browser. Server revocation could not be confirmed.",
} as const;

export type LoginNotice = keyof typeof loginNotices;

export function matchesOrigin(request: NextRequest, config: PreviewAuth) {
  return request.nextUrl.origin === config.origin;
}

export function sameOriginPost(request: NextRequest, config: PreviewAuth) {
  return matchesOrigin(request, config) && request.headers.get("origin") === config.origin;
}

export function authUnavailable() {
  return new NextResponse(null, { status: 404, headers: privateHeaders() });
}

export function authRedirect(location: string) {
  return new NextResponse(null, {
    status: 303,
    headers: { ...privateHeaders(), Location: location },
  });
}

export function loginRedirect(notice: LoginNotice) {
  return authRedirect("/login?result=" + notice);
}

function privateHeaders() {
  return {
    "Cache-Control": "private, no-store, max-age=0",
    "Referrer-Policy": "no-referrer",
    "X-Robots-Tag": "noindex, nofollow",
  };
}

export function readCallbackValue(request: NextRequest, field: "code" | "token_hash") {
  const query = request.nextUrl.searchParams;
  if (query.has("error") || query.has("error_code") || query.has("error_description")) return null;
  const values = query.getAll(field);
  const value = values[0];
  return values.length === 1 && value && /^[A-Za-z0-9_-]{1,512}$/.test(value) ? value : null;
}

export async function readEmailParameter(request: NextRequest): Promise<string | undefined> {
  const contentType = request.headers.get("content-type")?.split(";")[0]?.trim().toLowerCase();
  if (contentType !== "application/x-www-form-urlencoded" || !request.body) return undefined;

  const bytes = new Uint8Array(1024);
  const reader = request.body.getReader();
  let length = 0;
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      if (length + value.byteLength > bytes.byteLength) {
        await reader.cancel();
        return undefined;
      }
      bytes.set(value, length);
      length += value.byteLength;
    }
    const values = new URLSearchParams(new TextDecoder("utf-8", { fatal: true })
      .decode(bytes.subarray(0, length))).getAll("email");
    return values.length === 1 ? values[0] : undefined;
  } catch {
    return undefined;
  } finally {
    reader.releaseLock();
  }
}
