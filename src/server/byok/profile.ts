import "server-only";

import { constants } from "node:fs";
import { lstat, open } from "node:fs/promises";
import { homedir } from "node:os";
import { createHash, timingSafeEqual } from "node:crypto";
import { join, relative } from "node:path";
import { z } from "zod";

import { byokModel, byokProvider } from "@/services/generation/byok-quick";
import { providerGrant, providerLimits, type QualifiedProviderPolicy } from "./provider-policy";

const profileDir = join(homedir(), ".aftercut-byok");
const permitVersion = "groq-quick-v1";
const hash = z.string().regex(/^[a-f0-9]{64}$/u);
const common = {
  accountEvidence: z.literal("verified-free-user-owned"),
  ownerId: z.uuid(),
  qualificationEvidence: hash,
  expiresAt: z.iso.datetime(),
};
const legacy = z.strictObject({
  version: z.literal(permitVersion),
  model: z.literal(byokModel),
  ...common,
  ...providerLimits,
});
export type ByokProfile = z.infer<typeof legacy>;

// No request can supply or upgrade a grant. Each grant names one exact reviewed
// model, key fingerprint and budget; the owner and daily allowance are shared.
const multi = z.strictObject({
  version: z.literal("account-quick-v2"),
  ...common,
  grants: z.array(providerGrant).min(1).max(3).refine(rows =>
    new Set(rows.map(row => row.selection.provider)).size === rows.length),
});

// Preserve the original Groq wire contract, expiry and spent marker. A v1
// permit can never authorize a different host, even for the same model family.
const permit = z.preprocess(raw => {
  const original = legacy.safeParse(raw);
  if (!original.success) return raw;
  const { model, accountEvidence, ownerId, qualificationEvidence, expiresAt } = original.data;
  const { keyFingerprint, maxProviderBytes, maxPromptTokens, maxCompletionTokens,
    maxCombinedTokens, maxResponseBytes, deadlineMs } = original.data;
  return {
    version: "account-quick-v2", accountEvidence, ownerId, qualificationEvidence, expiresAt,
    grants: [{
      selection: { provider: byokProvider, model }, costPolicy: "verified-no-charge",
      keyFingerprint, maxProviderBytes, maxPromptTokens, maxCompletionTokens,
      maxCombinedTokens, maxResponseBytes, deadlineMs,
    }],
  };
}, multi);

type BudgetOwner = Pick<ByokProfile, "ownerId" | "expiresAt">;
type OperatorProfile = BudgetOwner & {
  revision: string;
  grants: readonly QualifiedProviderPolicy[];
};

export function sha256(value: string | Buffer) {
  return createHash("sha256").update(value).digest("hex");
}

async function readPrivateFile(name: string, maxBytes: number) {
  const file = await open(join(profileDir, name), constants.O_RDONLY | constants.O_NOFOLLOW | constants.O_NONBLOCK);
  try {
    const stat = await file.stat();
    if (!stat.isFile() || stat.uid !== process.getuid?.() || (stat.mode & 0o077) !== 0 ||
        stat.size === 0 || stat.size > maxBytes) return null;
    const bytes = Buffer.alloc(maxBytes + 1);
    let length = 0;
    while (length < bytes.length) {
      const { bytesRead } = await file.read(bytes, length, bytes.length - length, length);
      if (bytesRead === 0) break;
      length += bytesRead;
    }
    return length <= maxBytes ? bytes.subarray(0, length) : null;
  } finally {
    await file.close();
  }
}

export async function getByokProfile(): Promise<OperatorProfile | null> {
  if (process.env.NODE_ENV !== "development" || !process.getuid || !constants.O_NOFOLLOW ||
      process.env.AFTERCUT_BYOK_PREVIEW !== "owner-local" ||
      process.env.AFTERCUT_BYOK_BOUND_PID !== String(process.pid)) return null;

  // Native Windows cannot apply these POSIX permission checks. Use WSL/Linux.
  const fromRepo = relative(process.cwd(), profileDir);
  if (!fromRepo.startsWith("../")) return null;
  try {
    const dir = await lstat(profileDir);
    if (!dir.isDirectory() || dir.uid !== process.getuid() || (dir.mode & 0o077) !== 0) return null;
    const raw = await readPrivateFile("owner-profile.json", 8_192);
    if (!raw) return null;
    const parsed = permit.safeParse(JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(raw)));
    if (!parsed.success || !profileFresh(parsed.data)) return null;
    const evidence = await readPrivateFile("qualification.md", 16_384);
    if (!evidence || sha256(evidence) !== parsed.data.qualificationEvidence) return null;
    const { ownerId, expiresAt, grants } = parsed.data;
    return {
      ownerId, expiresAt, revision: sha256(raw),
      grants: grants.map(({ openRouter, ...rest }) => ({
        ...rest, expiresAt, ...(openRouter ? { openRouter } : {}),
      })),
    };
  } catch {
    return null;
  }
}

export function profileFresh(profile: BudgetOwner, now = Date.now()) {
  const ttl = Date.parse(profile.expiresAt) - now;
  return ttl > 0 && ttl <= 60 * 60 * 1_000 && profile.expiresAt.slice(0, 10) === new Date(now).toISOString().slice(0, 10);
}

export function matchesByokKey(profile: Pick<ByokProfile, "keyFingerprint">, key: string) {
  return timingSafeEqual(Buffer.from(profile.keyFingerprint, "hex"), Buffer.from(sha256(key), "hex"));
}

function markerPath(ownerId: string, now: number) {
  const date = new Date(now).toISOString().slice(0, 10);
  return join(profileDir, "used-" + date + "-" + sha256(permitVersion + ":" + ownerId));
}

export async function byokBudgetAvailable(profile: BudgetOwner) {
  const now = Date.now();
  if (!profileFresh(profile, now)) return false;
  try {
    await lstat(markerPath(profile.ownerId, now));
    return false;
  } catch (error) {
    return error instanceof Error && "code" in error && error.code === "ENOENT";
  }
}

/** Consume at most one dispatch per authorized owner per UTC day, including failures. */
export async function reserveByokAttempt(profile: BudgetOwner) {
  const now = Date.now();
  if (!profileFresh(profile, now)) return false;
  try {
    // Exclusive creation closes concurrent requests and survives a process restart.
    const file = await open(markerPath(profile.ownerId, now), "wx", 0o600);
    try {
      await file.sync();
    } finally {
      await file.close();
    }
    const dir = await open(profileDir, constants.O_RDONLY | constants.O_DIRECTORY | constants.O_NOFOLLOW);
    try {
      await dir.sync();
    } finally {
      await dir.close();
    }
    return profileFresh(profile);
  } catch {
    return false;
  }
}
