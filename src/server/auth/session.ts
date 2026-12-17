import "server-only";

import { type CookieOptions, createServerClient } from "@supabase/ssr";
import type { NextRequest, NextResponse } from "next/server";

import type { PreviewAuth } from "./config";

const cookieName = "aftercut-preview-auth";
// Match the pinned SSR session, legacy verifier, flow index and individual
// verifier families, optionally followed by a canonical numeric chunk suffix.
const authCookie = /^aftercut-preview-auth(-code-verifier|-flows-code-verifier|-flow-[A-Za-z0-9_-]{8,64}-code-verifier)?(?:\.(?:0|[1-9][0-9]*))?$/;
const verifierLifetimeSeconds = 20 * 60;

function cookieFamily(name: string): "session" | "verifier" | null {
  const match = authCookie.exec(name);
  if (!match || match[0] !== name) return null;
  return match[1] ? "verifier" : "session";
}

function writeCookie(response: NextResponse, name: string, value: string, options: CookieOptions) {
  const maxAge = cookieFamily(name) === "verifier"
    ? Math.min(options.maxAge ?? verifierLifetimeSeconds, verifierLifetimeSeconds)
    : options.maxAge;
  response.cookies.set(name, value, {
    path: "/", sameSite: "lax", httpOnly: true, secure: false,
    maxAge, expires: options.expires,
  });
}

// Isolated server-only PKCE adapter; not an account or project ownership boundary.
export function createPreviewSession(request: NextRequest, config: PreviewAuth) {
  const known = new Map(request.cookies.getAll()
    .filter(({ name }) => cookieFamily(name) !== null)
    .map(({ name, value }) => [name, value]));
  return sessionAdapter(config, known);
}

// Signup never sees a browser's login cookies, flow index or fallback verifier.
// The pinned SSR client writes a separate slot for each PKCE flow.
export function isolatedSignupSession(config: PreviewAuth, slot?: { flowId: string; verifier: string }) {
  const name = (flowId: string) => cookieName + "-flow-" + flowId + "-code-verifier";
  const known = new Map<string, string>();
  if (slot) known.set(name(slot.flowId), slot.verifier);
  const session = sessionAdapter(config, known);
  return {
    client: session.client,
    verifier: (flowId: string) => known.get(name(flowId)),
    applySession: (response: NextResponse) => session.apply(response, true),
  };
}

function sessionAdapter(config: PreviewAuth, known: Map<string, string>) {
  const changes = new Map<string, { value: string; options: CookieOptions }>();
  const protectedHeaders = new Headers();

  const client = createServerClient(config.supabaseUrl, config.key, {
    cookieOptions: { name: cookieName, path: "/", sameSite: "lax", httpOnly: true, secure: false },
    cookies: {
      getAll: () => [...known].map(([name, value]) => ({ name, value })),
      setAll: (cookies, headers) => {
        for (const { name, value, options } of cookies) {
          if (cookieFamily(name) === null) continue;
          if (options.maxAge === 0) known.delete(name);
          else known.set(name, value);
          changes.set(name, { value, options });
        }
        for (const [name, value] of Object.entries(headers)) {
          if (["cache-control", "expires", "pragma"].includes(name.toLowerCase())) {
            protectedHeaders.set(name, value);
          }
        }
      },
    },
    global: {
      fetch: (input, init) => {
        const target = new URL(input instanceof Request ? input.url : input);
        if (target.origin !== config.supabaseUrl || !target.pathname.startsWith("/auth/v1/")) {
          return Promise.reject(new Error("Unexpected preview auth destination"));
        }
        const timeout = AbortSignal.timeout(8000);
        const signal = init?.signal ? AbortSignal.any([init.signal, timeout]) : timeout;
        return fetch(input, { ...init, signal, redirect: "error", cache: "no-store" });
      },
    },
  });

  function apply(response: NextResponse, sessionOnly = false) {
    protectedHeaders.forEach((value, name) => response.headers.set(name, value));
    for (const [name, { value, options }] of changes) {
      if (!sessionOnly || cookieFamily(name) === "session") writeCookie(response, name, value, options);
    }
    return response;
  }

  function applyVerifierCleanup(response: NextResponse) {
    // Failed OAuth must not write a session or create/replace a verifier.
    for (const [name, { options }] of changes) {
      if (cookieFamily(name) === "verifier" && options.maxAge === 0) {
        writeCookie(response, name, "", options);
      }
    }
    return response;
  }

  return { client, apply, applyVerifierCleanup };
}

export function clearPreviewSessionCookies(request: NextRequest, response: NextResponse) {
  // Also expire orphan chunks supplied by this browser, even if the SDK could
  // not read their index or confirmation of remote revocation was unavailable.
  for (const { name } of request.cookies.getAll()) {
    if (cookieFamily(name) !== null) writeCookie(response, name, "", { maxAge: 0 });
  }
  return response;
}
