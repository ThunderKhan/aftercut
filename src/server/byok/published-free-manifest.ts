import "server-only";

import { constants } from "node:fs";
import { lstat, open, realpath } from "node:fs/promises";
import { isAbsolute, join, normalize, relative, sep } from "node:path";
import { z } from "zod";

const maxBytes = 8192;
const day = 24 * 60 * 60 * 1000;
const fileName = "published-free-models.v1.json";
const groqId = /^[A-Za-z0-9][A-Za-z0-9._/-]{0,127}(?![\s\S])/u;
const googleId = /^[A-Za-z0-9][A-Za-z0-9._-]{0,127}(?![\s\S])/u;
const entries = z.discriminatedUnion("provider", [
  z.strictObject({
    provider: z.literal("groq"), model: z.string().regex(groqId),
    pricingSource: z.literal("https://console.groq.com/docs/models"),
    quotaSource: z.literal("https://console.groq.com/docs/rate-limits"),
  }),
  z.strictObject({
    provider: z.literal("google"), model: z.string().regex(googleId),
    pricingSource: z.literal("https://aistudio.google.com/docs/pricing"),
    quotaSource: z.literal("https://aistudio.google.com/docs/rate-limits"),
  }),
]);
const schema = z.strictObject({
  schemaVersion: z.literal(1), reviewedAt: z.iso.datetime(), expiresAt: z.iso.datetime(),
  tier: z.literal("published-free-text"), entries: z.array(entries).min(1).max(48),
});
type PublishedFreeManifest = z.infer<typeof schema>;
export function parsePublishedFreeManifest(input: unknown, now: number): PublishedFreeManifest | null {
  const v = schema.safeParse(input);
  if (!v.success || !Number.isFinite(now)) return null;
  const { reviewedAt, expiresAt } = v.data;
  const reviewed = Date.parse(reviewedAt), expiry = Date.parse(expiresAt);
  if (!Number.isFinite(reviewed) || !Number.isFinite(expiry) || reviewed > now || expiry <= now ||
      expiry <= reviewed || expiry - reviewed > day) return null;
  const ids = v.data.entries.map(row => row.provider + ":" + row.model);
  return new Set(ids).size === ids.length ? v.data : null;
}

export function publishedFreeCandidates(
  manifest: PublishedFreeManifest | null,
  provider: "groq" | "google",
  listed: readonly string[],
): string[] | null {
  if (!manifest) return null;
  const visible = new Set(listed);
  return manifest.entries.filter(row => row.provider === provider && visible.has(row.model))
    .map(row => row.model).sort().slice(0, 32);
}

/** Optional local operator evidence; reread on explicit refresh. This is never a generation grant. */
export async function readPublishedFreeManifest(
  dir = process.env.AFTERCUT_PUBLISHED_FREE_MODELS_DIR,
  now: () => number = Date.now,
): Promise<PublishedFreeManifest | null> {
  const uid = process.getuid?.();
  if (uid === undefined || !dir || !isAbsolute(dir) || normalize(dir) !== dir ||
      !constants.O_NOFOLLOW || !constants.O_NONBLOCK) return null;
  try {
    if (await realpath(dir) !== dir) return null;
    const fromProject = relative(await realpath(process.cwd()), dir);
    if (!isAbsolute(fromProject) && fromProject !== ".." && !fromProject.startsWith(".." + sep)) return null;
    const info = await lstat(dir);
    if (!info.isDirectory() || info.uid !== uid || (info.mode & 0o777) !== 0o700) return null;
    const file = await open(join(dir, fileName), constants.O_RDONLY | constants.O_NOFOLLOW | constants.O_NONBLOCK);
    try {
      const stat = await file.stat();
      if (!stat.isFile() || stat.uid !== uid || stat.nlink !== 1 ||
          (stat.mode & 0o777) !== 0o600 || stat.size > maxBytes) return null;
      const bytes = Buffer.alloc(maxBytes + 1);
      let filled = 0;
      while (filled < bytes.length) {
        const { bytesRead } = await file.read(bytes, filled, bytes.length - filled, filled);
        if (!bytesRead) break;
        filled += bytesRead;
      }
      const final = await file.stat();
      if (filled > maxBytes || filled !== stat.size || final.size !== stat.size ||
          final.mtimeMs !== stat.mtimeMs || final.ctimeMs !== stat.ctimeMs) return null;
      const content = new TextDecoder("utf-8", { fatal: true }).decode(bytes.subarray(0, filled));
      return parsePublishedFreeManifest(JSON.parse(content), now());
    } finally {
      await file.close();
    }
  } catch {
    return null;
  }
}
