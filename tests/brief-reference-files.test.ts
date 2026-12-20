import { expect, it, vi } from "vitest";

import { briefReferenceAccept, briefReferenceLimit, prepareBriefReferenceFiles } from "@/browser/brief-reference-files";
import { briefArtworkLimits, checkedDimensions, LocalArtworkError } from "@/services/artwork";
import { privateTextByteLimit, privateTextTotalByteLimit } from "@/services/private-text";
import { asReleaseContextDraft, contextScalarFields, normalizeReleaseContext, privateBriefLimit, releaseContextDraft, savedReleaseContext } from "@/services/release-context";

function txt(name: string, content: string = "Local release note.") {
  return new File([content], name, { type: "text/plain" });
}

const captions = "1\r\n00:00:01,500 --> 00:00:02,750\r\nFirst caption.\r\n\r\n" +
  "2\r\n00:00:04,000 --> 00:00:05,500\r\nSecond caption.\r\n";

it("accepts bounded SRT locally using the same filename, MIME and chronological timing checks", async () => {
  expect(briefReferenceAccept.split(",")).toContain(".srt");
  const timing = new File([captions], "cut.srt", { type: "application/x-subrip" });
  const absentMime = new File([captions], "other.SRT");
  const invalid = new File(["1\n00:00:02,000 --> 00:00:01,000\nReversed."], "timing.srt");
  const unsafeType = new File([captions], "bad-type.srt", { type: "text/html" });
  const duplicate = new File([captions.replaceAll("\r\n", "\n")], "cut.srt", { type: "text/plain" });
  const result = await prepareBriefReferenceFiles([timing, absentMime, invalid, unsafeType, duplicate], []);
  expect(result.items.map(({ name }) => name)).toEqual(["cut.srt", "other.SRT"]);
  for (const item of result.items) {
    if (item.kind !== "text") throw new Error("Expected a local subtitle input");
    const { kind, text, spans } = item.prepared;
    expect(kind).toBe("srt");
    expect(text).not.toContain("\r");
    expect(spans.map(({ start, end, timing }) => ({ body: text.slice(start, end), timing }))).toEqual([
      { body: "First caption.", timing: { cue: 1, fromMs: 1_500, toMs: 2_750 } },
      { body: "Second caption.", timing: { cue: 2, fromMs: 4_000, toMs: 5_500 } },
    ]);
  }
  expect(result.issues.map(({ name, message }) => [name, message])).toEqual([
    ["timing.srt", "Subtitle block 1 has an invalid cue number, timestamp or caption."],
    ["bad-type.srt", "The file type does not match this text file extension."],
    ["cut.srt", "This text file is already attached."],
  ]);
});

it("rejects an oversized subtitle before reading it", async () => {
  const large = new File(["x".repeat(privateTextByteLimit + 1)], "large.srt");
  const read = vi.spyOn(large, "arrayBuffer");
  const result = await prepareBriefReferenceFiles([large], []);
  expect(result.items).toEqual([]);
  expect(result.issues).toEqual([expect.objectContaining({ name: "large.srt", message: expect.stringContaining("too large") })]);
  expect(read).not.toHaveBeenCalled();
});

it("accepts valid text in a mixed batch, keeps same-name files distinct and rejects invalid data locally", async () => {
  const invalid = new File([new Uint8Array([0xc3, 0x28])], "broken.txt", { type: "text/plain" });
  const falsePhoto = new File(["Not a PNG"], "fake.png", { type: "image/png" });
  const wrongMime = new File(["Local release note."], "mislabeled.txt", { type: "text/html" });
  const untrustedMimeRead = vi.spyOn(wrongMime, "arrayBuffer");
  const result = await prepareBriefReferenceFiles([
    txt("same.txt"), invalid, falsePhoto, wrongMime, txt("same.txt", "Different private note."),
  ], []);
  expect(result.items.map(({ name }) => name)).toEqual(["same.txt", "same.txt"]);
  expect(new Set(result.items.map(({ id }) => id)).size).toBe(2);
  expect(result.issues.map(({ name, message }) => [name, message])).toEqual([
    ["broken.txt", "We couldn’t read this note. Save it as a plain-text (.txt) file and try again."],
    ["fake.png", expect.stringContaining("supported PNG or JPEG")],
    ["mislabeled.txt", "The file type does not match this text file extension."],
  ]);
  expect(untrustedMimeRead).not.toHaveBeenCalled();
});

it("checks both file size and cumulative item limits before reading files", async () => {
  const oversized = txt("oversized.txt", "a".repeat(privateTextByteLimit + 1));
  const oversizedRead = vi.spyOn(oversized, "arrayBuffer");
  const initial = await prepareBriefReferenceFiles([oversized, ...Array.from({ length: briefReferenceLimit }, (_, index) => txt(index + ".txt"))], []);
  expect(initial.items).toHaveLength(briefReferenceLimit);
  expect(initial.issues).toEqual([expect.objectContaining({ name: "oversized.txt", message: expect.stringContaining("Try splitting it") })]);
  expect(oversizedRead).not.toHaveBeenCalled();

  const additional = txt("additional.txt");
  const additionalRead = vi.spyOn(additional, "arrayBuffer");
  const atCap = await prepareBriefReferenceFiles([additional], initial.items);
  expect(atCap.items).toEqual([]);
  expect(atCap.issues).toEqual([expect.objectContaining({ name: "additional.txt", message: expect.stringContaining("20 files") })]);
  expect(additionalRead).not.toHaveBeenCalled();
  const afterRemoval = await prepareBriefReferenceFiles([additional], initial.items.slice(1));
  expect(afterRemoval.items).toHaveLength(1);
  expect(afterRemoval.issues).toEqual([]);
});

it("rejects normalized text duplicates in the same or a later selection and accepts them after removal", async () => {
  const windows = txt("take.txt", "First line.\r\nSecond line.");
  const unix = txt("take.txt", "First line.\nSecond line.");
  const different = txt("take.txt", "Different take.");
  const duplicateIssue = expect.objectContaining({ name: "take.txt", message: "This text file is already attached." });
  const first = await prepareBriefReferenceFiles([windows, unix], []);
  expect(first.items).toHaveLength(1);
  expect(first.issues).toEqual([duplicateIssue]);
  const next = await prepareBriefReferenceFiles([unix, different], first.items);
  expect(next.items).toHaveLength(1);
  expect(next.issues).toEqual([duplicateIssue]);
  const afterRemoval = await prepareBriefReferenceFiles([unix], next.items);
  expect(afterRemoval.items).toHaveLength(1);
  expect(afterRemoval.issues).toEqual([]);
});

it("bounds unsupported-file feedback without reading the rest of a large batch", async () => {
  const files = Array.from({ length: 40 }, (_, index) => new File(["not allowed"], `upload-${index}.pdf`));
  const result = await prepareBriefReferenceFiles([...files, txt("skipped.txt")], []);
  expect(result.items).toEqual([]);
  expect(result.issues).toHaveLength(33);
  expect(result.issues.at(-1)).toEqual(expect.objectContaining({ name: "Additional files", message: expect.stringContaining("9 files") }));
});

it("allows larger notes but bounds their combined size before reading", async () => {
  const payload = "x".repeat(privateTextByteLimit);
  const full = Array.from({ length: privateTextTotalByteLimit / privateTextByteLimit }, (_, index) => txt("full-" + index + ".txt", payload));
  const accepted = await prepareBriefReferenceFiles(full, []);
  expect(accepted.items).toHaveLength(8);
  expect(accepted.issues).toEqual([]);
  const extra = txt("extra.txt");
  const read = vi.spyOn(extra, "arrayBuffer");
  const rejected = await prepareBriefReferenceFiles([extra], accepted.items);
  expect(rejected.items).toEqual([]);
  expect(rejected.issues).toEqual([expect.objectContaining({ message: expect.stringContaining("too large together") })]);
  expect(read).not.toHaveBeenCalled();
});

it("accepts larger photos only with the bounded Brief profile", () => {
  expect(() => checkedDimensions(6000, 4000)).toThrow(LocalArtworkError);
  expect(checkedDimensions(6000, 4000, briefArtworkLimits)).toEqual({ width: 6000, height: 4000 });
  expect(() => checkedDimensions(6001, 4000, briefArtworkLimits)).toThrow(LocalArtworkError);
});

it("validates and reloads longer private briefs at the same limit as the editor", () => {
  const content = "x".repeat(privateBriefLimit);
  expect(contextScalarFields[0][2]).toBe(privateBriefLimit);
  const draft = releaseContextDraft.parse({ ...asReleaseContextDraft(), brief: content });
  const saved = normalizeReleaseContext(draft, undefined, () => crypto.randomUUID());
  expect(asReleaseContextDraft(savedReleaseContext.parse(saved)).brief).toBe(content);
  expect(releaseContextDraft.safeParse({ ...asReleaseContextDraft(), brief: content + "x" }).success).toBe(false);
});
