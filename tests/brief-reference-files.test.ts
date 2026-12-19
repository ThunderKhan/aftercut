import { expect, it, vi } from "vitest";

import { prepareBriefReferenceFiles } from "@/browser/brief-reference-files";

function txt(name: string, content: string = "Local release note.") {
  return new File([content], name, { type: "text/plain" });
}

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
    ["broken.txt", "The file is not valid UTF-8. Re-save it as UTF-8 and try again."],
    ["fake.png", expect.stringContaining("supported PNG or JPEG")],
    ["mislabeled.txt", "The file type does not match this text file extension."],
  ]);
  expect(untrustedMimeRead).not.toHaveBeenCalled();
});

it("checks both file size and cumulative item limits before reading files", async () => {
  const oversized = txt("oversized.txt", "a".repeat(128 * 1024 + 1));
  const oversizedRead = vi.spyOn(oversized, "arrayBuffer");
  const initial = await prepareBriefReferenceFiles([oversized, txt("1.txt"), txt("2.txt"), txt("3.txt")], []);
  expect(initial.items).toHaveLength(3);
  expect(initial.issues).toEqual([expect.objectContaining({ name: "oversized.txt", message: expect.stringContaining("128 KiB") })]);
  expect(oversizedRead).not.toHaveBeenCalled();

  const additional = txt("4.txt");
  const additionalRead = vi.spyOn(additional, "arrayBuffer");
  const atCap = await prepareBriefReferenceFiles([additional], initial.items);
  expect(atCap.items).toEqual([]);
  expect(atCap.issues).toEqual([expect.objectContaining({ name: "4.txt", message: expect.stringContaining("Up to 3") })]);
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
  const files = Array.from({ length: 20 }, (_, index) => new File(["not allowed"], `upload-${index}.pdf`));
  const result = await prepareBriefReferenceFiles([...files, txt("skipped.txt")], []);
  expect(result.items).toEqual([]);
  expect(result.issues).toHaveLength(13);
  expect(result.issues.at(-1)).toEqual(expect.objectContaining({ name: "Additional files", message: expect.stringContaining("9 files") }));
});
