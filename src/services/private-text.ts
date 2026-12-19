import { z } from "zod";

export const privateTextByteLimit = 256 * 1024;
export const privateTextSourceLimit = 20;
export const privateTextTotalByteLimit = 2 * 1024 * 1024;

export function privateTextBytes(sources: readonly { bytes: number }[]) {
  return sources.reduce((total, { bytes }) => total + bytes, 0);
}
const passageLimit = 650;
const chunkLength = 1000;
const kindSchema = z.enum(["txt", "srt"]);
type TextKind = z.infer<typeof kindSchema>;
const acceptedMime: Record<TextKind, ReadonlySet<string>> = {
  txt: new Set(["", "text/plain"]),
  srt: new Set(["", "text/plain", "application/x-subrip", "application/srt", "text/srt"]),
};
export const textRetention = z.enum(["after-analysis", "until-removed"]);
export type TextRetention = z.infer<typeof textRetention>;

const timing = z.strictObject({
  cue: z.int().positive(),
  fromMs: z.int().nonnegative(),
  toMs: z.int().positive(),
});
const bounds = z.strictObject({
  start: z.int().nonnegative(),
  end: z.int().positive(),
  timing: timing.optional(),
});
type Bounds = z.infer<typeof bounds>;

const sourceFields = {
  name: z.string().min(1).max(200),
  kind: kindSchema,
  mime: z.string().max(80),
  bytes: z.int().positive().max(privateTextByteLimit),
  text: z.string().min(1).max(privateTextByteLimit),
};
function validSpans(kind: TextKind, text: string, spans: Bounds[]): boolean {
  let previousEnd = 0;
  let lastStart = 0;
  let lastCue = 0;
  for (const span of spans) {
    if (span.start < previousEnd || span.end <= span.start || span.end > text.length || !text.slice(span.start, span.end).trim()) return false;
    previousEnd = span.end;
    if (kind === "txt" && span.timing) return false;
    if (kind === "srt") {
      if (!span.timing || span.timing.cue <= lastCue || span.timing.fromMs < lastStart ||
          span.timing.toMs <= span.timing.fromMs) return false;
      lastCue = span.timing.cue;
      lastStart = span.timing.fromMs;
    }
  }
  return true;
}
function validSource(source: { name: string; kind: TextKind; mime: string; text: string; spans: Bounds[] }) {
  return kindFromName(source.name) === source.kind &&
    acceptedMime[source.kind].has(source.mime) &&
    validSpans(source.kind, source.text, source.spans);
}

export const preparedTextSource = z.strictObject({
  ...sourceFields,
  spans: z.array(bounds).min(1).max(passageLimit),
}).refine(validSource);
export type PreparedTextSource = z.infer<typeof preparedTextSource>;

export const privateTextSource = z.strictObject({
  ...sourceFields,
  id: z.uuid(),
  attachedAt: z.iso.datetime(),
  retention: textRetention,
  spans: z.array(bounds.extend({ id: z.uuid() })).min(1).max(passageLimit),
}).refine((asset) => validSource(asset) && new Set(asset.spans.map(({ id }) => id)).size === asset.spans.length);
export type PrivateTextSource = z.infer<typeof privateTextSource>;

export class TextSourceError extends Error {}

function kindFromName(name: string): TextKind | undefined {
  if (!name || name.length > 200 || /[/\\]/u.test(name) ||
      Array.from(name).some((char) => char.charCodeAt(0) < 32 || char.charCodeAt(0) === 127)) return undefined;
  const match = /\.(txt|srt)$/iu.exec(name)?.[1]?.toLowerCase();
  return match === "txt" || match === "srt" ? match : undefined;
}

function groupLines(text: string) {
  const groups: Array<{ start: number; end: number }> = [];
  let offset = 0;
  let start: number | undefined;
  let end = 0;
  for (const line of text.split("\n")) {
    if (line.trim()) {
      start ??= offset;
      end = offset + line.length;
    } else if (start !== undefined) {
      groups.push({ start, end });
      start = undefined;
    }
    offset += line.length + 1;
  }
  if (start !== undefined) groups.push({ start, end });
  return groups;
}

function parseText(text: string) {
  const spans: Bounds[] = [];
  for (const group of groupLines(text)) {
    for (let start = group.start; start < group.end;) {
      let end = Math.min(start + chunkLength, group.end);
      if (end < group.end) {
        const last = text.charCodeAt(end - 1);
        if (last >= 0xd800 && last <= 0xdbff) end -= 1;
      }
      if (text.slice(start, end).trim()) spans.push({ start, end });
      start = end;
      if (spans.length > passageLimit) throw new TextSourceError("This text has too many separate passages. Attach a shorter excerpt.");
    }
  }
  return spans;
}

function milliseconds(time: string): number {
  const match = /^(\d{2,3}):([0-5]\d):([0-5]\d),(\d{3})$/u.exec(time);
  if (!match) return NaN;
  return (Number(match[1]) * 3600 + Number(match[2]) * 60 + Number(match[3])) * 1000 + Number(match[4]);
}

function parseSubtitles(text: string) {
  const spans: Bounds[] = [];
  let lastNumber = 0;
  let lastStart = 0;
  for (const block of groupLines(text)) {
    const first = text.indexOf("\n", block.start);
    const second = first >= 0 ? text.indexOf("\n", first + 1) : -1;
    const cueLine = first < 0 ? "" : text.slice(block.start, first).trim();
    const timingLine = second < 0 ? "" : text.slice(first + 1, second).trim();
    const match = /^([0-9:,]+)[ \t]+-->[ \t]+([0-9:,]+)$/u.exec(timingLine);
    const cue = /^\d{1,9}$/u.test(cueLine) ? Number(cueLine) : NaN;
    const fromMs = match?.[1] ? milliseconds(match[1]) : NaN;
    const toMs = match?.[2] ? milliseconds(match[2]) : NaN;
    if (first < block.start || second <= first || second >= block.end ||
        !Number.isSafeInteger(cue) || cue <= lastNumber ||
        !Number.isFinite(fromMs) || !Number.isFinite(toMs) || fromMs < lastStart || toMs <= fromMs) {
      throw new TextSourceError("Subtitle block " + (spans.length + 1) + " has an invalid cue number, timestamp or caption.");
    }
    spans.push({ start: second + 1, end: block.end, timing: { cue, fromMs, toMs } });
    if (spans.length > passageLimit) throw new TextSourceError("This subtitle file has too many cues. Attach a shorter excerpt.");
    lastNumber = cue;
    lastStart = fromMs;
  }
  return spans;
}

export function preparePrivateTextSource(name: string, mime: string, bytes: Uint8Array): PreparedTextSource {
  const kind = kindFromName(name);
  if (!kind) throw new TextSourceError("Choose a file ending in .txt or .srt.");
  const contentType = mime.trim().toLowerCase();
  if (!acceptedMime[kind].has(contentType)) throw new TextSourceError("The file type does not match this text file extension.");
  if (!bytes.length) throw new TextSourceError("Choose a file with some text in it.");
  if (bytes.length > privateTextByteLimit) throw new TextSourceError("This note is too large. Try splitting it into smaller text files.");
  let text: string;
  try {
    text = new TextDecoder("utf-8", { fatal: true }).decode(bytes).replace(/\r\n?/g, "\n");
  } catch {
    throw new TextSourceError("The file is not valid UTF-8. Re-save it as UTF-8 and try again.");
  }
  if (Array.from(text).some((char) => {
    const code = char.charCodeAt(0);
    return (code < 32 && code !== 9 && code !== 10) || code === 127;
  })) throw new TextSourceError("This file contains non-text bytes. Choose a UTF-8 text file.");
  if (!text.trim()) throw new TextSourceError("This file does not contain any text.");
  const spans = kind === "txt" ? parseText(text) : parseSubtitles(text);
  const result = preparedTextSource.safeParse({ name, kind, mime: contentType, bytes: bytes.length, text, spans });
  if (!result.success) throw new TextSourceError("Could not identify a valid text passage in this file.");
  return result.data;
}

export function retainPrivateTextSource(
  prepared: PreparedTextSource, retention: TextRetention, attachedAt: string, mintId: () => string,
): PrivateTextSource {
  return privateTextSource.parse({
    ...prepared, attachedAt, retention, id: mintId(),
    spans: prepared.spans.map((span) => ({ ...span, id: mintId() })),
  });
}

export function readPrivateTextEvidence(source: PrivateTextSource) {
  return source.spans.map(({ id, start, end, timing }) => ({
    id,
    assetId: source.id,
    type: source.kind,
    text: source.text.slice(start, end),
    from: start,
    to: end,
    ...(timing ? { timing } : {}),
    provenance: "private-creator-supplied-text" as const,
  }));
}
