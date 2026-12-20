import type { ReadinessField } from "./release-readiness";

export const localReviewPhraseLimits = {
  count: 20, phraseCodePoints: 160, totalCodePoints: 1_600, sourceUnits: 4_000,
} as const;

type ReviewCopy = Readonly<{
  title: string;
  description: string;
  hashtags: readonly string[];
  tags: readonly string[];
}>;

type ReviewFinding = Readonly<{
  field: ReadinessField;
  severity: "advisory";
  code: "private-literal-match";
}>;

const fields = ["title", "description", "hashtags", "tags"] as const;

type PhraseError = "input-size" | "too-many" | "phrase-size" | "total-size" | "invalid-characters";
type ParsedPhrases = { ok: true; phrases: string[] } | { ok: false; code: PhraseError };

function invalidCharacter(character: string): boolean {
  const unit = character.charCodeAt(0);
  return unit < 32 || (unit >= 127 && unit <= 159) || unit === 0x2028 || unit === 0x2029 ||
    (character.length === 1 && unit >= 0xd800 && unit <= 0xdfff);
}

function parseDeclarations(declarations: readonly unknown[]): ParsedPhrases {
  const phrases = new Set<string>();
  let rawUnits = 0;
  let points = 0;
  for (const declaration of declarations) {
    if (typeof declaration !== "string") return { ok: false, code: "invalid-characters" };
    rawUnits += declaration.length;
    if (rawUnits > localReviewPhraseLimits.sourceUnits) return { ok: false, code: "input-size" };
    if (declaration.includes("\r") || declaration.includes("\n")) return { ok: false, code: "invalid-characters" };
    const phrase = declaration.trim().normalize("NFC");
    if (!phrase) continue;
    const characters = Array.from(phrase);
    if (characters.some(invalidCharacter)) return { ok: false, code: "invalid-characters" };
    if (characters.length > localReviewPhraseLimits.phraseCodePoints) return { ok: false, code: "phrase-size" };
    if (phrases.has(phrase)) continue;
    if (phrases.size >= localReviewPhraseLimits.count) return { ok: false, code: "too-many" };
    points += characters.length;
    if (points > localReviewPhraseLimits.totalCodePoints) return { ok: false, code: "total-size" };
    phrases.add(phrase);
  }
  return { ok: true, phrases: [...phrases] };
}

/** Validate a new, explicitly saved list as a whole; no partial writes. */
export function parseLocalReviewPhrases(text: string): ParsedPhrases {
  if (text.length > localReviewPhraseLimits.sourceUnits) return { ok: false, code: "input-size" };
  return parseDeclarations(text.replaceAll("\r\n", "\n").split("\n"));
}

/** Transaction boundary for normalized new declarations, not a legacy reader. */
export function validateLocalReviewPhraseArray(declarations: unknown): ParsedPhrases {
  if (!Array.isArray(declarations)) return { ok: false, code: "invalid-characters" };
  if (declarations.length > localReviewPhraseLimits.count) return { ok: false, code: "too-many" };
  return parseDeclarations(declarations);
}

/**
 * Browser-local review aid, not a semantic spoiler review or approval rule.
 * Trim the outside of a declared phrase, then compare case-sensitive NFC
 * substrings. Do not fold case, remove punctuation, translate or join fields
 * or tokens. Repeated phrases and repeated matches do not multiply warnings.
 * Legacy declarations that cannot be checked within these bounds are reported
 * as partial coverage, rather than mistaken for a completed negative check.
 */
export function inspectLocalReviewPhrases(copy: ReviewCopy, declarations: unknown): Readonly<{
  coverage: "complete" | "partial";
  findings: readonly ReviewFinding[];
}> {
  if (declarations === undefined) return { coverage: "complete", findings: [] };
  if (!Array.isArray(declarations)) return { coverage: "partial", findings: [] };

  const phrases = new Set<string>();
  let capacity = localReviewPhraseLimits.totalCodePoints;
  let partial = declarations.length > localReviewPhraseLimits.count;
  for (const declaration of declarations.slice(0, localReviewPhraseLimits.count)) {
    // Check the raw UTF-16 ceiling before trimming or normalizing legacy data.
    if (typeof declaration !== "string" || declaration.length > localReviewPhraseLimits.phraseCodePoints * 2) {
      partial = true;
      continue;
    }
    const phrase = declaration.trim().normalize("NFC");
    const characters = Array.from(phrase);
    const points = characters.length;
    if (!points) continue;
    if (points > localReviewPhraseLimits.phraseCodePoints || characters.some(invalidCharacter)) {
      partial = true;
      continue;
    }
    if (phrases.has(phrase)) continue;
    if (points > capacity) {
      partial = true;
      continue;
    }
    phrases.add(phrase);
    capacity -= points;
  }

  const findings: ReviewFinding[] = [];
  if (phrases.size) {
    for (const field of fields) {
      const raw = copy[field];
      const parts = typeof raw === "string" ? [raw] : raw;
      const matches = parts.some(part => {
        const text = part.normalize("NFC");
        for (const phrase of phrases) if (text.includes(phrase)) return true;
        return false;
      });
      if (matches) findings.push({ field, severity: "advisory", code: "private-literal-match" });
    }
  }
  return { coverage: partial ? "partial" : "complete", findings };
}
