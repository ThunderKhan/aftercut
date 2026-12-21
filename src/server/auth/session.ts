import "server-only";

import { type CookieOptions, createServerClient } from "@supabase/ssr";
import type { NextRequest, NextResponse } from "next/server";

import type { PreviewAuth, StudioGoogleAuth } from "./config";

const cookieName = "aftercut-preview-auth";
// Keep the existing Studio-only namespace across public/restricted modes.
const restrictedCookieName = "aftercut-restricted-google";
const studioEmailCookieName = "aftercut-studio-email";
type CookieNamespace = typeof cookieName | typeof restrictedCookieName | typeof studioEmailCookieName;
// Match the pinned SSR session, legacy verifier, flow index and individual
// verifier families, optionally followed by a canonical numeric chunk suffix.
const authCookie = /^(aftercut-preview-auth|aftercut-restricted-google|aftercut-studio-email)(-code-verifier|-flows-code-verifier|-flow-[A-Za-z0-9_-]{8,64}-code-verifier)?(?:\.(?:0|[1-9][0-9]*))?$/;
const verifierLifetimeSeconds = 20 * 60;

function cookieFamily(name: string, namespace: CookieNamespace): "session" | "verifier" | null {
  const match = authCookie.exec(name);
  if (!match || match[0] !== name || match[1] !== namespace) return null;
  return match[2] ? "verifier" : "session";
}

function allowedCookie(name: string, namespace: CookieNamespace) {
  const family = cookieFamily(name, namespace);
  return family && (namespace !== studioEmailCookieName || family === "verifier");
}

function writeCookie(response: NextResponse, name: string, value: string, options: CookieOptions, namespace: CookieNamespace) {
  const maxAge = cookieFamily(name, namespace) === "verifier"
    ? Math.min(options.maxAge ?? verifierLifetimeSeconds, verifierLifetimeSeconds)
    : options.maxAge;
  response.cookies.set(name, value, {
    path: "/", sameSite: "lax", httpOnly: true, secure: process.env.NODE_ENV === "production",
    maxAge, expires: options.expires,
  });
}

function createRequestSession(request: NextRequest, config: PreviewAuth, namespace: CookieNamespace) {
  const known = new Map(request.cookies.getAll()
    .filter(({ name }) => allowedCookie(name, namespace))
    .map(({ name, value }) => [name, value]));
  return sessionAdapter(config, known, namespace);
}

// Isolated server-only PKCE adapter; not an account or project ownership boundary.
export function createPreviewSession(request: NextRequest, config: PreviewAuth) {
  return createRequestSession(request, config, cookieName);
}

export function createRestrictedSession(request: NextRequest, config: StudioGoogleAuth) {
  return createRequestSession(request, config, restrictedCookieName);
}

export function isolatedRestrictedSession(config: StudioGoogleAuth) {
  return sessionAdapter(config, new Map(), restrictedCookieName);
}

export function hasRestrictedSessionCookie(request: NextRequest) {
  return request.cookies.getAll().some(({ name }) => cookieFamily(name, restrictedCookieName) === "session");
}

function hasVerifierCookie(request: NextRequest, namespace: CookieNamespace) {
  return request.cookies.getAll().some(({ name, value }) => value &&
    cookieFamily(name, namespace) === "verifier" && !name.includes("-flows-code-verifier"));
}

export function hasRestrictedVerifierCookie(request: NextRequest) {
  return hasVerifierCookie(request, restrictedCookieName);
}

// Email and Google can be pending independently. This namespace cannot read
// or write a session, even if Supabase unexpectedly returns tokens at kickoff.
export function createStudioEmailExchange(config: StudioGoogleAuth, request?: NextRequest) {
  return request ? createRequestSession(request, config, studioEmailCookieName)
    : sessionAdapter(config, new Map(), studioEmailCookieName, true);
}

export function hasStudioEmailVerifierCookie(request: NextRequest) {
  return hasVerifierCookie(request, studioEmailCookieName);
}

export function clearStudioEmailVerifierCookies(request: NextRequest, response: NextResponse) {
  return clearSessionCookies(request, response, studioEmailCookieName, true);
}

// Expire orphan chunks even if the SDK could not read the index or confirm revocation.
function clearSessionCookies(request: NextRequest, response: NextResponse, namespace: CookieNamespace, verifiersOnly = false) {
  for (const { name } of request.cookies.getAll()) {
    const family = cookieFamily(name, namespace);
    if (family && (!verifiersOnly || family === "verifier")) {
      writeCookie(response, name, "", { maxAge: 0 }, namespace);
    }
  }
  return response;
}

export function clearPreviewSessionCookies(request: NextRequest, response: NextResponse) {
  return clearSessionCookies(request, response, cookieName);
}

export function clearRestrictedSessionCookies(request: NextRequest, response: NextResponse, verifiersOnly = false) {
  return clearSessionCookies(request, response, restrictedCookieName, verifiersOnly);
}

// Signup never sees a browser's login cookies, flow index or fallback verifier.
// The pinned SSR client writes a separate slot for each PKCE flow.
export function isolatedSignupSession(config: PreviewAuth, slot?: { flowId: string; verifier: string }) {
  const name = (flowId: string) => cookieName + "-flow-" + flowId + "-code-verifier";
  const known = new Map<string, string>();
  if (slot) known.set(name(slot.flowId), slot.verifier);
  const session = sessionAdapter(config, known, cookieName);
  return {
    client: session.client,
    verifier: (flowId: string) => known.get(name(flowId)),
    applySession: (response: NextResponse) => session.apply(response, true),
  };
}

function sessionAdapter(config: PreviewAuth, known: Map<string, string>, namespace: CookieNamespace,
  neutralPasswordSignup = false) {
  const changes = new Map<string, { value: string; options: CookieOptions }>();
  const protectedHeaders = new Headers();

  const client = createServerClient(config.supabaseUrl, config.key, {
    cookieOptions: { name: namespace, path: "/", sameSite: "lax", httpOnly: true, secure: process.env.NODE_ENV === "production" },
    cookies: {
      getAll: () => [...known].map(([name, value]) => ({ name, value })),
      setAll: (cookies, headers) => {
        for (const { name, value, options } of cookies) {
          if (!allowedCookie(name, namespace)) continue;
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
        const result = fetch(input, { ...init, signal, redirect: "error", cache: "no-store" });
        if (!neutralPasswordSignup || target.pathname !== "/auth/v1/signup") return result;
        // Keep verifier cookies and response headers identical on registration,
        // duplicate, auto-confirm, or mail refusal. Do not forward auth data.
        // The callback still validates real Auth responses without masking.
        return result.then(() => Response.json({}), () => Response.json({}));
      },
    },
  });

  function apply(response: NextResponse, sessionOnly = false) {
    protectedHeaders.forEach((value, name) => response.headers.set(name, value));
    for (const [name, { value, options }] of changes) {
      if (!sessionOnly || cookieFamily(name, namespace) === "session") writeCookie(response, name, value, options, namespace);
    }
    return response;
  }

  function applyVerifierCleanup(response: NextResponse) {
    // Failed OAuth must not write a session or create/replace a verifier.
    for (const [name, { options }] of changes) {
      if (cookieFamily(name, namespace) === "verifier" && options.maxAge === 0) {
        writeCookie(response, name, "", options, namespace);
      }
    }
    return response;
  }

  return { client, apply, applyVerifierCleanup };
}
