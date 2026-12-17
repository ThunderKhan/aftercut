import "server-only";

import { randomBytes, timingSafeEqual } from "node:crypto";
import type { NextRequest, NextResponse } from "next/server";

const name = "aftercut-preview-email-request";
const pattern = /^[A-Za-z0-9_-]{43}$/;
const scope = { path: "/auth/confirm", sameSite: "lax", httpOnly: true, secure: false } as const;

export function makeEmailChallenge() {
  return randomBytes(32).toString("base64url");
}

export function setEmailChallenge(response: NextResponse, challenge: string) {
  response.cookies.set(name, challenge, { ...scope, maxAge: 20 * 60 });
  return response;
}

export function removeEmailChallenge(response: NextResponse) {
  response.cookies.set(name, "", { ...scope, maxAge: 0 });
  return response;
}

export function matchesEmailChallenge(request: NextRequest) {
  const value = request.cookies.get(name)?.value;
  const supplied = request.nextUrl.searchParams.getAll("challenge");
  const expected = supplied[0];
  return Boolean(value && supplied.length === 1 && expected && pattern.test(value) && pattern.test(expected) &&
    timingSafeEqual(Buffer.from(value), Buffer.from(expected)));
}
