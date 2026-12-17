import "server-only";

import { constants } from "node:fs";
import { lstat, open } from "node:fs/promises";
import { homedir } from "node:os";
import { createHash, timingSafeEqual } from "node:crypto";
import { join, relative } from "node:path";
import { z } from "zod";

import { byokModel } from "@/services/generation/byok-quick";

const profileDir = join(homedir(), ".aftercut-byok");
const permitVersion = "groq-quick-v1";
const hash = z.string().regex(/^[a-f0-9]{64}$/u);
const permit = z.strictObject({
  version: z.literal(permitVersion),
  accountEvidence: z.literal("verified-free-user-owned"),
  model: z.literal(byokModel),
  ownerId: z.uuid(),
  keyFingerprint: hash,
  qualificationEvidence: hash,
  expiresAt: z.iso.datetime(),
  maxProviderBytes: z.int().min(1).max(8_192),
  maxPromptTokens: z.int().min(1).max(6_144),
  maxCompletionTokens: z.int().min(1).max(2_048),
  maxCombinedTokens: z.int().min(1).max(8_000),
  maxResponseBytes: z.int().min(1).max(65_536),
  deadlineMs: z.int().min(1_000).max(15_000),
}).refine(p => p.maxPromptTokens + p.maxCompletionTokens <= p.maxCombinedTokens);

export type ByokProfile = z.infer<typeof permit>;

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

export async function getByokProfile(): Promise<ByokProfile | null> {
  if (process.env.NODE_ENV !== "development" || !process.getuid || !constants.O_NOFOLLOW ||
      process.env.AFTERCUT_BYOK_PREVIEW !== "owner-local" ||
      process.env.AFTERCUT_BYOK_BOUND_PID !== String(process.pid)) return null;

  // Native Windows cannot apply these POSIX permission checks. Use WSL/Linux.
  const fromRepo = relative(process.cwd(), profileDir);
  if (!fromRepo.startsWith("../")) return null;
  try {
    const dir = await lstat(profileDir);
    if (!dir.isDirectory() || dir.uid !== process.getuid() || (dir.mode & 0o077) !== 0) return null;
    const raw = await readPrivateFile("owner-profile.json", 2_048);
    if (!raw) return null;
    const parsed = permit.safeParse(JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(raw)));
    if (!parsed.success || !profileFresh(parsed.data)) return null;
    const evidence = await readPrivateFile("qualification.md", 16_384);
    if (!evidence || sha256(evidence) !== parsed.data.qualificationEvidence) return null;
    return parsed.data;
  } catch {
    return null;
  }
}

export function profileFresh(profile: ByokProfile, now = Date.now()) {
  const ttl = Date.parse(profile.expiresAt) - now;
  return ttl > 0 && ttl <= 60 * 60 * 1_000 && profile.expiresAt.slice(0, 10) === new Date(now).toISOString().slice(0, 10);
}

export function matchesByokKey(profile: ByokProfile, key: string) {
  return timingSafeEqual(Buffer.from(profile.keyFingerprint, "hex"), Buffer.from(sha256(key), "hex"));
}

function markerPath(ownerId: string, now: number) {
  const date = new Date(now).toISOString().slice(0, 10);
  return join(profileDir, "used-" + date + "-" + sha256(permitVersion + ":" + ownerId));
}

export async function byokBudgetAvailable(profile: ByokProfile) {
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
export async function reserveByokAttempt(profile: ByokProfile) {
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
