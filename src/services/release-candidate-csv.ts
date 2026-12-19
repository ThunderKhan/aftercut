import { z } from "zod";

// This is not the selected-title Passport approval. The future caller must
// establish owner-bound, immutable candidate approval before creating this envelope.
const candidateStrategy = z.enum(["cinematic", "emotional", "curiosity", "discovery", "minimalist"]);
const candidate = z.strictObject({
  strategy: candidateStrategy,
  title: z.string().max(500).refine(text => text.isWellFormed() && text.trim().length > 0),
});
const approvedCandidateProjection = z.strictObject({
  schemaVersion: z.literal(1),
  scope: z.literal("approved-title-candidates"),
  revision: z.uuid(),
  approvedRevision: z.uuid(),
  candidates: z.array(candidate).length(5).refine(rows => new Set(rows.map(row => row.strategy)).size === 5),
});
const currentRevision = z.uuid();

// RFC 4180 quoting does not prevent formulas. Reject ambiguous leading text
// rather than appending a spreadsheet-specific escape that changes the value.
// Normalization is for screening only; the serialized text remains unchanged.
function inertCell(text: string): boolean {
  if (/[\p{Cf}\p{Cs}]/u.test(text) || /[\p{Cc}]/u.test(text.replace(/[\r\n]/gu, ""))) return false;
  if (/^[\r\n\u2028\u2029]/u.test(text)) return false;
  return text.split(/\r\n?|\n|\u2028|\u2029/u).every(line => !/^[=+\-@'−]/u.test(line.normalize("NFKC").trimStart()));
}

function cell(text: string): string {
  return '"' + text.replaceAll('"', '""') + '"';
}

/**
 * Internal, disconnected serialization primitive. A matching revision is
 * necessary, not authorization. No route, storage read, or UI uses this API.
 * @param trustedCurrentRevision Current owner-bound revision from a future trusted caller.
 */
export function buildApprovedCandidateCsv(projection: unknown, trustedCurrentRevision: unknown) {
  const parsed = approvedCandidateProjection.safeParse(projection);
  const current = currentRevision.safeParse(trustedCurrentRevision);
  if (!parsed.success || !current.success || parsed.data.revision !== current.data ||
      parsed.data.approvedRevision !== current.data || !parsed.data.candidates.every(row => inertCell(row.title))) return null;

  return {
    mimeType: "text/csv;charset=utf-8",
    content: "strategy,title\r\n" + parsed.data.candidates.map(({ strategy, title }) =>
      cell(strategy) + "," + cell(title),
    ).join("\r\n") + "\r\n",
  } as const;
}
