import { type NextRequest, NextResponse } from "next/server";
import { z } from "zod";

import { readBoundedJson } from "@/server/byok/json-body";
import {
  applyMfaCookies, beginMfaIntent, beginMfaStatusCheck, confirmedStepUp, getLocalMfaConfig, hasMfaSessionCookie,
  inspectMfaCaller, issueMfaIntent, mfaDirectoryReady, mfaEnrollmentMs, mfaIntentMatchesSession, mfaMutationActive,
  readMfaIntent, reserveMfaAttempt, setupName,
} from "@/server/auth/mfa-local";
import { sameOwnerOrigin } from "@/server/auth/verified-owner";
import { mfaRequest, mfaSetupKey, type MfaPanel } from "@/services/account-mfa";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

type Caller = NonNullable<Awaited<ReturnType<typeof inspectMfaCaller>>>;
type FailureCode = Extract<MfaPanel, { state: "error" }>["code"];
const factorId = z.uuid();
const checkWindow = 90_000;

function panel(body: MfaPanel, status = 200) {
  return NextResponse.json(body, { status, headers: {
    "Cache-Control": "private, no-store, max-age=0",
    "Referrer-Policy": "no-referrer",
    "X-Content-Type-Options": "nosniff",
    "X-Robots-Tag": "noindex, nofollow",
  } });
}

function error(code: FailureCode, status: number) {
  return panel({ schemaVersion: 1, state: "error", code }, status);
}

function factorState(caller: Caller) {
  const verified = caller.factors.filter(factor => factor.status === "verified");
  if (verified.length) {
    const totp = verified.filter(factor => factor.factor_type === "totp");
    const factor = totp.length === 1 ? totp[0] : undefined;
    return factor && factorId.safeParse(factor.id).success
      ? { kind: "verify" as const, factorId: factor.id, pending: false }
      : { kind: "unsupported" as const };
  }
  if (!caller.recentOAuth) return { kind: "fresh-sign-in" as const };
  if (!caller.factors.length) return { kind: "enroll" as const };
  const only = caller.factors.length === 1 ? caller.factors[0] : undefined;
  return only?.factor_type === "totp" && only.status === "unverified" && only.friendly_name === setupName &&
      factorId.safeParse(only.id).success
    ? { kind: "verify" as const, factorId: only.id, pending: true }
    : { kind: "unsupported" as const };
}

export async function GET(request: NextRequest) {
  const config = getLocalMfaConfig();
  if (!config || !sameOwnerOrigin(request, config.auth) || !await mfaDirectoryReady()) {
    return panel({ schemaVersion: 1, state: "closed" });
  }
  if (!hasMfaSessionCookie(request)) return panel({ schemaVersion: 1, state: "sign-in" });
  const finish = beginMfaStatusCheck();
  if (!finish) return error("wait", 429);
  try {
    const caller = await inspectMfaCaller(request, config.auth, config.ownerId);
    if (!caller) return panel({ schemaVersion: 1, state: "sign-in" });
    if (request.signal.aborted) return error("stale", 409);
    if (caller.claims.aal === "aal2") return applyMfaCookies(caller.session, panel({ schemaVersion: 1, state: "complete" }));
    const selected = factorState(caller);
    if (selected.kind === "unsupported" || selected.kind === "fresh-sign-in") {
      return applyMfaCookies(caller.session, panel({ schemaVersion: 1, state: selected.kind }));
    }
    return applyMfaCookies(caller.session, panel({
      schemaVersion: 1,
      state: selected.kind === "verify" && selected.pending ? "pending" : selected.kind,
      ...issueMfaIntent(caller.claims, config.auth.supabaseUrl, selected, checkWindow),
    }));
  } finally {
    finish();
  }
}

export async function POST(request: NextRequest) {
  const config = getLocalMfaConfig();
  if (!config || !sameOwnerOrigin(request, config.auth) || !await mfaDirectoryReady()) {
    return panel({ schemaVersion: 1, state: "closed" }, 403);
  }
  if (mfaMutationActive()) return error("busy", 409);
  if (!hasMfaSessionCookie(request)) return panel({ schemaVersion: 1, state: "sign-in" }, 401);

  const input = mfaRequest.safeParse(await readBoundedJson(
    request, 256, AbortSignal.any([request.signal, AbortSignal.timeout(3_000)]),
  ));
  if (!input.success) return error("invalid", 400);
  const granted = readMfaIntent(input.data.intent, config.ownerId, config.auth.supabaseUrl);
  if (!granted || input.data.action !== granted.phase.kind || request.signal.aborted) return error("stale", 409);

  // Bound every attempted Auth operation for a valid issued mutation intent,
  // before reading user/claims or reaching enrollment/verification.
  if (!await reserveMfaAttempt(config.auth.supabaseUrl, config.ownerId)) return error("wait", 429);
  const finish = !request.signal.aborted ? beginMfaIntent(granted) : null;
  if (!finish) return error("stale", 409);

  try {
    const caller = await inspectMfaCaller(request, config.auth, config.ownerId);
    if (!caller) return panel({ schemaVersion: 1, state: "sign-in" }, 401);
    const factor = factorState(caller);
    if (request.signal.aborted || caller.claims.aal !== "aal1" ||
        !mfaIntentMatchesSession(granted, caller.claims) || factor.kind !== granted.phase.kind ||
        (granted.phase.kind === "verify" &&
          (factor.kind !== "verify" || factor.factorId !== granted.phase.factorId || factor.pending !== granted.phase.pending))) {
      return error("stale", 409);
    }

    if (input.data.action === "enroll") {
      // Explicit and single-use; never enroll automatically on opening the page
      // or replace/revoke an existing authentication factor.
      const result = await caller.session.client.auth.mfa.enroll({
        factorType: "totp", friendlyName: setupName, issuer: "Aftercut",
      });
      if (result.error || result.data.type !== "totp" || !factorId.safeParse(result.data.id).success) {
        return error("unverified", 409);
      }
      const setupKey = mfaSetupKey.safeParse(result.data.totp.secret);
      if (!setupKey.success || request.signal.aborted) return error("unverified", 409);
      // Only Supabase's manual setup key is returned once to this active browser.
      // No SVG, otpauth URI, persistence or external QR image.
      return applyMfaCookies(caller.session, panel({
        schemaVersion: 1, state: "setup", setupKey: setupKey.data,
        ...issueMfaIntent(caller.claims, config.auth.supabaseUrl, {
          kind: "verify", factorId: result.data.id, pending: true,
        }, mfaEnrollmentMs),
      }));
    }

    if (granted.phase.kind !== "verify") return error("stale", 409);
    const result = await caller.session.client.auth.mfa.challengeAndVerify({
      factorId: granted.phase.factorId,
      code: input.data.code,
    });
    if (result.error || !result.data?.access_token || request.signal.aborted ||
        !await confirmedStepUp(caller.session, config.auth, caller.claims, result.data.access_token) ||
        request.signal.aborted) return error("unverified", 409);

    // SDK's staged cookie writes are committed only after the returned token
    // independently proves this exact owner's existing session reached AAL2.
    return applyMfaCookies(caller.session, panel({ schemaVersion: 1, state: "complete" }));
  } catch {
    return error("unverified", 409);
  } finally {
    finish();
  }
}
