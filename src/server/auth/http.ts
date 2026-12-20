import "server-only";

import { type NextRequest, NextResponse } from "next/server";

import { type PreviewAuth } from "./config";

export const loginNotices = {
  "studio-email-requested": "If a confirmation email can be sent, check your inbox. Open the link in this browser within 20 minutes. Already have an account? Sign in below or continue with Google.",
  "studio-email-invalid": "This email link couldn’t be used. Request a new one and open it in the same browser.",
  "email-requested": "If the address matches your account, check your inbox for a sign-in link.",
  "confirm-email": "If you receive a confirmation email, open the link in this browser within 20 minutes. Already confirmed? Sign in below.",
  "email-failed": "The link could not be requested. You can still continue as a guest.",
  "sign-in-failed": "We couldn’t sign you in. Try again or continue as a guest.",
  "signed-out": "Signed out of this browser. Your local drafts are unchanged.",
  "sign-out-unconfirmed": "Signed out of this browser. Server revocation could not be confirmed.",
} as const;

export const authNoStore = "private, no-store, max-age=0";
const privateHeaders = {
  "Cache-Control": authNoStore,
  "Referrer-Policy": "no-referrer",
  "X-Robots-Tag": "noindex, nofollow",
};

export type LoginNotice = keyof typeof loginNotices;

export function matchesOrigin(request: NextRequest, config: PreviewAuth) {
  return request.nextUrl.origin === config.origin;
}

export function sameOriginPost(request: NextRequest, config: PreviewAuth) {
  return matchesOrigin(request, config) && request.headers.get("origin") === config.origin;
}

export function authUnavailable() {
  return new NextResponse(null, { status: 404, headers: privateHeaders });
}

export function authRedirect(location: string) {
  return new NextResponse(null, {
    status: 303,
    headers: { ...privateHeaders, Location: location },
  });
}

export function loginRedirect(notice: LoginNotice) {
  return authRedirect("/login?result=" + notice);
}

export function authJson(body: unknown, status = 200) {
  return NextResponse.json(body, {
    status,
    headers: { ...privateHeaders, "X-Content-Type-Options": "nosniff" },
  });
}

export function readCallbackValue(request: NextRequest, field: "code" | "token_hash") {
  const query = request.nextUrl.searchParams;
  if (query.has("error") || query.has("error_code") || query.has("error_description")) return null;
  const values = query.getAll(field);
  const value = values[0];
  return values.length === 1 && value && /^[A-Za-z0-9_-]{1,512}$/.test(value) ? value : null;
}

export async function readEmailParameter(request: NextRequest): Promise<string | undefined> {
  const values = (await readAuthForm(request))?.getAll("email");
  return values?.length === 1 ? values[0] : undefined;
}

export async function readAuthForm(request: NextRequest, limit = 1024) {
  const contentType = request.headers.get("content-type")?.split(";")[0]?.trim().toLowerCase();
  if (contentType !== "application/x-www-form-urlencoded" || !request.body) return undefined;

  const bytes = new Uint8Array(limit);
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
    return new URLSearchParams(new TextDecoder("utf-8", { fatal: true })
      .decode(bytes.subarray(0, length)));
  } catch {
    return undefined;
  } finally {
    reader.releaseLock();
  }
}
