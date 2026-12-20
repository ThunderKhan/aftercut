import { z } from "zod";

import {
  buildLocalEvidenceInventory, localEvidenceScopeKey, resolveLocalEvidence,
  type LocalEvidenceScope,
} from "@/services/local-evidence";

type Inventory = Extract<ReturnType<typeof buildLocalEvidenceInventory>, { ok: true }>["inventory"];
type EvidenceRecord = Extract<ReturnType<typeof resolveLocalEvidence>, { ok: true }>["record"];
type TextRecord = Extract<EvidenceRecord, { kind: "supplied" | "local-text" }>;
type PaletteRecord = Extract<EvidenceRecord, { kind: "local-palette" }>;

const id = z.uuid();
const localTextBudget = 64 * 1024;
const sourceLimit = 64;
const utf8 = new TextEncoder();
const exactText = z.string().refine((value) => value.length <= 1_600 && value.trim().length > 0 && value.isWellFormed());
const idSet = z.array(id).min(1).max(sourceLimit).refine((ids) => new Set(ids).size === ids.length);
const selection = z.strictObject({ schemaVersion: z.literal(1), sourceIds: idSet });
const proposal = z.strictObject({
  schemaVersion: z.literal(1),
  excerpts: z.array(z.strictObject({ sourceRef: id, quote: exactText })).max(sourceLimit),
  interpretations: z.array(z.strictObject({
    category: z.enum(["theme", "tone", "audience"]),
    text: exactText,
    basisSourceRefs: idSet,
  })).max(32),
  unknowns: z.array(exactText).max(16),
});

type EvidenceFailure =
  | "SCOPE_MISMATCH" | "INVALID_SELECTION" | "UNKNOWN_SOURCE" | "SOURCE_KIND_NOT_ALLOWED"
  | "TEXT_SOURCE_REQUIRED" | "INVALID_TEXT_SOURCE" | "TEXT_BUDGET_EXCEEDED"
  | "INVALID_PROPOSAL" | "UNSELECTED_TEXT_SOURCE" | "QUOTE_NOT_PRESENT";
const fail = (code: EvidenceFailure) => ({ ok: false as const, code });

function measure(source: PaletteRecord) {
  const { width, height, palette } = source.artwork;
  return {
    sourceRef: source.id,
    provenance: "measured-browser-palette" as const,
    width,
    height,
    palette: palette.map(({ hex, percent }) => ({ hex, percent })),
  };
}

/**
 * Pure, text-only proposal validation. The caller supplies a trusted local
 * inventory and current scope; the proposal never declares an owner, model
 * or capability. Only explicitly selected text/cues can substantiate quoted
 * material or interpretation bases. Unvisited URLs and file-level metadata
 * are not textual evidence; a palette is a local measurement, not vision.
 *
 * A literal match proves that words appeared in the supplied source, not that
 * the words are true. This is not consent, a transport size guard, an approval,
 * a request encoder or a generation result. These limits bound a local review,
 * not a model allowance. A future route must impose its own qualified transport
 * limits and authorization before passing in any proposal.
 */
export function reconcileDeepTextEvidence(
  inventory: Inventory,
  currentScope: LocalEvidenceScope,
  rawSelection: unknown,
  rawProposal: unknown,
) {
  if (localEvidenceScopeKey(inventory.scope) !== localEvidenceScopeKey(currentScope)) return fail("SCOPE_MISMATCH");
  const selected = selection.safeParse(rawSelection);
  if (!selected.success) return fail("INVALID_SELECTION");

  const textSources = new Map<string, TextRecord>();
  const measurements: Array<ReturnType<typeof measure>> = [];
  let remainingBytes = localTextBudget;
  for (const sourceId of selected.data.sourceIds) {
    const source = resolveLocalEvidence(inventory, currentScope, sourceId);
    if (!source.ok) return fail(source.code === "scope-mismatch" ? "SCOPE_MISMATCH" : "UNKNOWN_SOURCE");
    const record = source.record;
    switch (record.kind) {
      case "supplied":
      case "local-text":
        // Measure only explicitly selected text. Never silently clip a source
        // or substitute its palette, asset, URL or neighboring cue for text.
        if (record.text.length > remainingBytes) return fail("TEXT_BUDGET_EXCEEDED");
        if (!record.text.isWellFormed()) return fail("INVALID_TEXT_SOURCE");
        remainingBytes -= utf8.encode(record.text).byteLength;
        if (remainingBytes < 0) return fail("TEXT_BUDGET_EXCEEDED");
        textSources.set(record.id, record);
        break;
      case "local-palette":
        measurements.push(measure(record));
        break;
      case "text-asset":
        return fail("SOURCE_KIND_NOT_ALLOWED");
    }
  }
  // A palette alone neither establishes textual evidence nor opts anyone
  // into a vision adapter or an automatic fallback.
  if (!textSources.size) return fail("TEXT_SOURCE_REQUIRED");

  const parsed = proposal.safeParse(rawProposal);
  if (!parsed.success) return fail("INVALID_PROPOSAL");

  const excerpts: Array<{
    sourceRef: string;
    quote: string;
    offsets: { start: number; end: number; basis: "normalized-attachment" | "supplied-text" };
    provenance: "literal-creator-source";
    timing?: { cue: number; fromMs: number; toMs: number };
  }> = [];
  for (const { sourceRef, quote } of parsed.data.excerpts) {
    const source = textSources.get(sourceRef);
    if (!source) return fail("UNSELECTED_TEXT_SOURCE");
    // Select the first exact occurrence within this already-identified source,
    // never a fuzzy match or a guess across different cues/assets.
    const relativeStart = source.text.indexOf(quote);
    if (relativeStart < 0) return fail("QUOTE_NOT_PRESENT");
    const start = (source.kind === "local-text" ? source.start : 0) + relativeStart;
    excerpts.push({
      sourceRef,
      quote,
      offsets: {
        start,
        end: start + quote.length,
        basis: source.kind === "local-text" ? "normalized-attachment" : "supplied-text",
      },
      provenance: "literal-creator-source",
      ...(source.kind === "local-text" && source.timing ? { timing: { ...source.timing } } : {}),
    });
  }

  for (const { basisSourceRefs } of parsed.data.interpretations) {
    if (basisSourceRefs.some((sourceRef) => !textSources.has(sourceRef))) return fail("UNSELECTED_TEXT_SOURCE");
  }

  return {
    ok: true as const,
    evidence: {
      schemaVersion: 1 as const,
      kind: "offline-text-proposal" as const,
      scope: { ...currentScope },
      excerpts,
      measurements,
      interpretations: parsed.data.interpretations.map(({ category, text, basisSourceRefs }) => ({
        category,
        text,
        basisSourceRefs,
        provenance: "unverified-interpretation" as const,
      })),
      unknowns: parsed.data.unknowns.map((text) => ({ text, provenance: "proposed-unknown" as const })),
    },
  };
}
