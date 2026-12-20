import { byokPublicInput, byokTopicLength } from "./byok-quick";

const excerptLimit = 100;
const unsafeDirection = /[\u061c\u200e\u200f\u202a-\u202e\u2066-\u2069]/u;

// Offer a complete short line only. Do not truncate paths, credentials or other tokens into a supposedly safe excerpt.
export function briefReferenceExcerpt(text: string): string | null {
  const line = text.split(/\r?\n/u).find(row => row.trim().length > 0)?.trim();
  if (!line || line.length > excerptLimit || unsafeDirection.test(line)) return null;
  return byokPublicInput.safeParse({ topic: line, language: "en" }).success ? line : null;
}

export function briefImageColorCue(colors: readonly string[]): string | null {
  const distinct = [...new Set(colors.filter(color => /^#[\dA-F]{6}$/u.test(color)))].slice(0, 3);
  return distinct.length ? "Image colors: " + distinct.join(", ") : null;
}

type AppendedCue = { ok: true; topic: string } | { ok: false; reason: "topic" | "duplicate" | "length" | "cue" };

export function appendBriefPublicCue(topic: string, cue: string): AppendedCue {
  const original = byokPublicInput.safeParse({ topic, language: "en" });
  if (!original.success) return { ok: false, reason: "topic" };
  if (unsafeDirection.test(cue) || !byokPublicInput.safeParse({ topic: cue, language: "en" }).success) {
    return { ok: false, reason: "cue" };
  }
  const base = original.data.topic;
  if (base.includes(cue)) return { ok: false, reason: "duplicate" };
  const combined = base + " · " + cue;
  if (combined.length > byokTopicLength) return { ok: false, reason: "length" };
  const validated = byokPublicInput.safeParse({ topic: combined, language: "en" });
  return validated.success ? { ok: true, topic: validated.data.topic } : { ok: false, reason: "cue" };
}
