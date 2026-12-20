import { z } from "zod";

export const privateBriefLimit = 12_000;

export const contextScalarFields = [
  ["brief", "Creative brief", privateBriefLimit],
  ["genre", "Genre", 160],
  ["mood", "Mood", 160],
  ["audience", "Intended audience", 160],
  ["intent", "Release intent", 600],
] as const;
const scalarLimits = { brief: privateBriefLimit, genre: 160, mood: 160, audience: 160, intent: 600 } as const;
const pastedLimit = 12_000;
const creditLimit = 180;
const linkLimit = 2_000;
const lineCount = 12;
const pasteKind = z.enum(["lyrics", "script"]);
const sourceKind = z.enum(["brief", "genre", "mood", "audience", "intent", "lyrics", "script", "credit", "link"]);

function newline(value: string) { return value.replace(/\r\n?/g, "\n"); }
function clean(value: string) { return newline(value).trim(); }
function entries(input: string) {
  return [...new Set(newline(input).split("\n").map((line) => line.trim()).filter(Boolean))];
}

function isWebReference(value: string): boolean {
  // Parse, but never canonicalize, navigate, resolve DNS or read the URL.
  if (!/^https?:\/\//iu.test(value) || /[\s\\]/u.test(value) ||
      Array.from(value).some((char) => char.charCodeAt(0) < 32 || char.charCodeAt(0) === 127)) return false;
  try {
    const { protocol, username, password, hostname } = new URL(value);
    return (protocol === "https:" || protocol === "http:") && Boolean(hostname) && !username && !password;
  } catch {
    return false;
  }
}

const textField = (max: number) => z.string().transform(clean).pipe(z.string().max(max, "Use " + max + " characters or fewer."));
const lineField = (max: number) => z.string().max((max + 2) * lineCount * 2, "This list is too long.").transform(entries).pipe(
  z.array(z.string().max(max, "Use " + max + " characters or fewer per line.")).max(lineCount, "Keep up to " + lineCount + " unique entries."),
);

export const releaseContextDraft = z.strictObject({
  brief: textField(scalarLimits.brief),
  genre: textField(scalarLimits.genre),
  mood: textField(scalarLimits.mood),
  audience: textField(scalarLimits.audience),
  intent: textField(scalarLimits.intent),
  pasteKind,
  pastedText: textField(pastedLimit),
  creditsText: lineField(creditLimit),
  linksText: lineField(linkLimit).refine((links) => links.every(isWebReference), {
    message: "Enter one valid HTTP or HTTPS URL per line, without embedded sign-in details.",
  }),
});
export type ReleaseContextDraft = z.input<typeof releaseContextDraft>;

const source = z.strictObject({ id: z.uuid(), kind: sourceKind, value: z.string().min(1) }).superRefine((entry, ctx) => {
  const { kind, value } = entry;
  const limit = kind === "lyrics" || kind === "script" ? pastedLimit :
    kind === "credit" ? creditLimit : kind === "link" ? linkLimit : scalarLimits[kind];
  if (value.length > limit || value !== clean(value) || (kind === "link" && !isWebReference(value))) {
    ctx.addIssue({ code: "custom", message: "Invalid saved source.", path: ["value"] });
  }
});
type ContextSource = z.infer<typeof source>;
type SourceData = Pick<ContextSource, "kind" | "value">;
const sourceKey = ({ kind, value }: SourceData) => kind + "\n" + value;

export const savedReleaseContext = z.strictObject({
  schemaVersion: z.literal(1),
  sources: z.array(source).min(1).max(contextScalarFields.length + 1 + lineCount * 2),
}).superRefine(({ sources }, ctx) => {
  const ids = new Set<string>();
  const content = new Set<string>();
  const counts = new Map<ContextSource["kind"], number>();
  for (const entry of sources) {
    ids.add(entry.id);
    content.add(sourceKey(entry));
    counts.set(entry.kind, (counts.get(entry.kind) ?? 0) + 1);
  }
  if (ids.size !== sources.length || content.size !== sources.length ||
      contextScalarFields.some(([kind]) => (counts.get(kind) ?? 0) > 1) ||
      (counts.get("lyrics") ?? 0) + (counts.get("script") ?? 0) > 1 ||
      (counts.get("credit") ?? 0) > lineCount || (counts.get("link") ?? 0) > lineCount) {
    ctx.addIssue({ code: "custom", message: "Duplicate or excessive sources.", path: ["sources"] });
  }
});
export type SavedReleaseContext = z.infer<typeof savedReleaseContext>;

export function asReleaseContextDraft(saved?: SavedReleaseContext): ReleaseContextDraft {
  const records = saved?.sources ?? [];
  const scalar = (kind: ContextSource["kind"]) => records.find((row) => row.kind === kind)?.value ?? "";
  const pasted = records.find((row) => row.kind === "lyrics" || row.kind === "script");
  return {
    brief: scalar("brief"),
    genre: scalar("genre"),
    mood: scalar("mood"),
    audience: scalar("audience"),
    intent: scalar("intent"),
    pasteKind: pasted?.kind === "lyrics" ? "lyrics" : "script",
    pastedText: pasted?.value ?? "",
    creditsText: records.filter(({ kind }) => kind === "credit").map(({ value }) => value).join("\n"),
    linksText: records.filter(({ kind }) => kind === "link").map(({ value }) => value).join("\n"),
  };
}

export function normalizeReleaseContext(
  input: z.output<typeof releaseContextDraft>, previous: SavedReleaseContext | undefined, mintId: () => string,
): SavedReleaseContext | undefined {
  const candidates: SourceData[] = [];
  for (const [kind] of contextScalarFields) if (input[kind]) candidates.push({ kind, value: input[kind] });
  if (input.pastedText) candidates.push({ kind: input.pasteKind, value: input.pastedText });
  for (const value of input.creditsText) candidates.push({ kind: "credit", value });
  for (const value of input.linksText) candidates.push({ kind: "link", value });
  if (!candidates.length) return undefined;
  const previousIds = new Map(previous?.sources.map((entry) => [sourceKey(entry), entry.id]));
  return savedReleaseContext.parse({
    schemaVersion: 1,
    sources: candidates.map((entry) => ({ ...entry, id: previousIds.get(sourceKey(entry)) ?? mintId() })),
  });
}

export function sameReleaseContext(previous?: SavedReleaseContext, next?: SavedReleaseContext): boolean {
  const a = previous?.sources ?? [];
  const b = next?.sources ?? [];
  return a.length === b.length && a.every((source, index) => {
    const candidate = b[index];
    return candidate !== undefined && source.id === candidate.id && sourceKey(source) === sourceKey(candidate);
  });
}

export function releaseContextData(saved?: SavedReleaseContext) {
  const sources = saved?.sources ?? [];
  const evidence = sources.filter(({ kind }) => kind !== "link").map(({ id, kind, value }) => ({
    id, kind, value, provenance: "creator-supplied-data" as const,
  }));
  // Links retain the exact creator-entered text. They are not evidence of web contents.
  const references = sources.filter(({ kind }) => kind === "link").map(({ id, value }) => ({
    id, url: value, provenance: "reference-only-not-read" as const,
  }));
  return { evidence, references };
}
