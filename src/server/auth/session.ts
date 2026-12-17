import "server-only";

import { type CookieOptions, createServerClient } from "@supabase/ssr";
import type { NextRequest, NextResponse } from "next/server";

import type { PreviewAuth } from "./config";

const cookieName = "aftercut-preview-auth";
const verifierName = cookieName + "-code-verifier";
const inNamespace = (name: string) => name === cookieName || name.startsWith(cookieName + ".") ||
  name === verifierName || name.startsWith(verifierName + ".");

// Isolated server-only PKCE adapter; not an account or project ownership boundary.
export function createPreviewSession(request: NextRequest, config: PreviewAuth) {
  const known = new Map(request.cookies.getAll()
    .filter(({ name }) => inNamespace(name))
    .map(({ name, value }) => [name, value]));
  const changes = new Map<string, { value: string; options: CookieOptions }>();
  const protectedHeaders = new Headers();

  const client = createServerClient(config.supabaseUrl, config.key, {
    cookieOptions: { name: cookieName, path: "/", sameSite: "lax", httpOnly: true, secure: false },
    cookies: {
      getAll: () => [...known].map(([name, value]) => ({ name, value })),
      setAll: (cookies, headers) => {
        for (const { name, value, options } of cookies) {
          if (!inNamespace(name)) continue;
          known.set(name, value);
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

  function apply(response: NextResponse) {
    protectedHeaders.forEach((value, name) => response.headers.set(name, value));
    for (const [name, { value, options }] of changes) {
      response.cookies.set(name, value, {
        path: "/", sameSite: "lax", httpOnly: true, secure: false,
        maxAge: options.maxAge, expires: options.expires,
      });
    }
    return response;
  }

  return { client, apply };
}
