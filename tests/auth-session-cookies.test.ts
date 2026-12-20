import type { CookieMethodsServer } from "@supabase/ssr";
import { NextRequest, NextResponse } from "next/server";
import { afterEach, expect, test, vi } from "vitest";

import { previewOrigin, type RestrictedGoogleAuth } from "@/server/auth/config";
import {
  clearPreviewSessionCookies, clearRestrictedSessionCookies, createPreviewSession,
  createRestrictedSession, hasRestrictedSessionCookie, hasRestrictedVerifierCookie,
  isolatedRestrictedSession, isolatedSignupSession,
} from "@/server/auth/session";

vi.mock("server-only", () => ({}));
const sdk = vi.fn<(...args: [string, string, {
  cookies: Required<Pick<CookieMethodsServer, "getAll" | "setAll">>;
}]) => object>(() => ({}));
vi.mock("@supabase/ssr", () => ({ createServerClient: (...args: Parameters<typeof sdk>) => sdk(...args) }));
afterEach(() => sdk.mockClear());

const owner = "aftercut-preview-auth";
const restricted = "aftercut-restricted-google";
const flowId = "eightChars";
const verifier = (prefix: string) => prefix + "-flow-" + flowId + "-code-verifier";
const flowIndex = (prefix: string) => prefix + "-flows-code-verifier";
const config: RestrictedGoogleAuth = {
  origin: previewOrigin, supabaseUrl: "https://" + "a".repeat(20) + ".supabase.co",
  key: "sb_publishable_" + "x".repeat(24), google: true, emailRecipient: undefined,
  restricted: { subject: "123456789", email: "user@example.invalid" },
};
const request = (...names: string[]) => new NextRequest(previewOrigin + "/auth/session-status", {
  headers: { cookie: names.map(name => name + "=fixture").join("; ") },
});
const cookies = () => sdk.mock.calls.at(-1)![2].cookies;

test("session construction reads exactly the chosen namespace and isolated adapters start with only their own input", async () => {
  const req = request(owner, owner + ".1", verifier(owner), owner + ".01", restricted, flowIndex(restricted), "guest-choice");
  createPreviewSession(req, config);
  expect((await cookies().getAll())?.map(c => c.name)).toEqual([owner, owner + ".1", verifier(owner)]);
  createRestrictedSession(req, config);
  expect((await cookies().getAll())?.map(c => c.name)).toEqual([restricted, flowIndex(restricted)]);
  isolatedRestrictedSession(config);
  expect(await cookies().getAll()).toEqual([]);
  isolatedSignupSession(config, { flowId, verifier: "signup-only" });
  expect(await cookies().getAll()).toEqual([{ name: verifier(owner), value: "signup-only" }]);
  expect(hasRestrictedSessionCookie(req)).toBe(true);
  expect(hasRestrictedVerifierCookie(req)).toBe(false);
  expect(hasRestrictedVerifierCookie(request(verifier(restricted)))).toBe(true);
});

test("full and verifier-only cleanup expire only canonical cookies in the designated family", () => {
  const req = request(owner, owner + ".9", verifier(owner), restricted, restricted + ".9",
    restricted + ".09", verifier(restricted), flowIndex(restricted) + ".0", "guest-choice");
  for (const [response, expected] of [
    [clearPreviewSessionCookies(req, new NextResponse()), [owner, owner + ".9", verifier(owner)]],
    [clearRestrictedSessionCookies(req, new NextResponse()), [restricted, restricted + ".9",
      verifier(restricted), flowIndex(restricted) + ".0"]],
    [clearRestrictedSessionCookies(req, new NextResponse(), true), [verifier(restricted), flowIndex(restricted) + ".0"]],
  ] as const) {
    expect(response.cookies.getAll()).toEqual(expected.map(name => expect.objectContaining({
      name, value: "", path: "/", sameSite: "lax", httpOnly: true, secure: false, maxAge: 0,
    })));
  }
});

test("SDK updates cannot cross namespaces; verifier writes retain their 20-minute cap and callback-only cleanup", async () => {
  const session = createRestrictedSession(request(verifier(restricted)), config);
  await cookies().setAll([
    { name: owner, value: "never-cross", options: {} },
    { name: restricted, value: "session", options: { maxAge: 3_600 } },
    { name: flowIndex(restricted), value: "index", options: { maxAge: 3_600 } },
    { name: verifier(restricted), value: "", options: { maxAge: 0 } },
  ], { "Cache-Control": "private, no-store", "X-Discard": "not forwarded" });

  const full = session.apply(new NextResponse());
  expect(full.cookies.get(owner)).toBeUndefined();
  expect(full.cookies.get(restricted)?.maxAge).toBe(3_600);
  expect(full.cookies.get(flowIndex(restricted))?.maxAge).toBe(1_200);
  expect(full.headers.get("Cache-Control")).toBe("private, no-store");
  expect(full.headers.has("X-Discard")).toBe(false);
  expect(session.apply(new NextResponse(), true).cookies.getAll().map(c => c.name)).toEqual([restricted]);
  expect(session.applyVerifierCleanup(new NextResponse()).cookies.getAll()).toEqual([
    expect.objectContaining({ name: verifier(restricted), value: "", maxAge: 0 }),
  ]);
});
