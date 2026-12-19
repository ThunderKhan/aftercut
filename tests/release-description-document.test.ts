import { describe, expect, it } from "vitest";

import { approvedPublicKit, initialEditorialDraft } from "@/services/editorial-kit";
import { releaseResult } from "@/services/release-contract";
import { buildReleaseDownload } from "@/services/release-export";
import legacyResult from "./fixtures/release-result.v1.json";

import {
  descriptionDocumentLimits, readLegacyReleaseDescription, releaseDescriptionDocument, serializeReleaseDescription,
} from "@/services/release-description-document";

const text = (value: string) => ({ type: "text", text: value });
const paragraph = (...content: unknown[]) => ({ type: "paragraph", content });
const doc = (...content: unknown[]) => ({ type: "doc", content });
const link = (label: string, href: string) => ({ ...text(label), marks: [{ type: "link", attrs: { href } }] });

describe("AC-032 release description boundary", () => {
  it("round-trips legacy Unicode, exact spaces, blank lines, and literal URLs with canonical newlines", () => {
    const legacy = "  नमस्ते 🎞️\r\n\r\nBlue Hour https://example.test/watch\rLast  \n";
    const read = readLegacyReleaseDescription(legacy);
    expect(read).not.toBeNull();
    expect(serializeReleaseDescription(read)).toBe(legacy.replace(/\r\n?/gu, "\n"));
    expect(serializeReleaseDescription(readLegacyReleaseDescription(""))).toBe("");
    const manyLines = "\n".repeat(descriptionDocumentLimits.blocks + 32);
    expect(serializeReleaseDescription(readLegacyReleaseDescription(manyLines))).toBe(manyLines);
  });

  it("preserves the approved v1 public projection and download bytes through local description conversion", () => {
    const source = releaseResult.parse(legacyResult);
    if (!source.ok) throw new Error("Expected the historical v1 kit fixture.");
    const legacyDescription = "नमस्ते 🎞️\r\n\r\nSéance — https://example.test/preview?q=film\r\n\r\n";
    const exactCanonical = legacyDescription.replace(/\r\n?/gu, "\n");
    const initial = initialEditorialDraft(source.kit);
    const approved = Object.freeze({
      ...initial, approvedRevision: initial.revision, description: legacyDescription,
    });
    const originalBytes = JSON.stringify(approved);
    const revision = approved.revision;
    const publicBefore = approvedPublicKit(approved, revision);
    // The local candidate preserves terminal blank lines; approved v1 public
    // copy already trims edge whitespace. Interior blank lines remain exact.
    expect(publicBefore?.description).toBe(exactCanonical.trim());
    const candidate = releaseDescriptionDocument.parse(readLegacyReleaseDescription(approved.description));
    const serialized = serializeReleaseDescription(candidate);
    if (serialized === null) throw new Error("Expected the converted v1 description.");
    expect(serialized).toBe(exactCanonical);
    const equivalentV1Fixture = { ...approved, description: serialized };
    expect(approvedPublicKit(equivalentV1Fixture, revision)).toEqual(publicBefore);

    const formats = ["txt", "markdown", "json"] as const;
    const downloads = formats.map(format => buildReleaseDownload(approved, revision, format));
    expect(downloads.every(download => download !== null)).toBe(true);
    expect(downloads[0]?.content).toContain(exactCanonical.trim());
    expect(JSON.parse(downloads[2]!.content).description).toBe(exactCanonical.trim());
    expect(formats.map(format => buildReleaseDownload(equivalentV1Fixture, revision, format))).toEqual(downloads);

    const invalid = doc(paragraph(link("broken candidate", "javascript:alert(1)")));
    expect(serializeReleaseDescription(invalid)).toBeNull();
    expect(approvedPublicKit({ ...approved, description: invalid }, revision)).toBeNull();
    expect(approvedPublicKit({ ...approved, approvedRevision: null }, revision)).toBeNull();
    for (const format of formats) {
      expect(buildReleaseDownload({ ...approved, description: invalid }, revision, format)).toBeNull();
    }
    expect(JSON.stringify(approved)).toBe(originalBytes);
    expect(formats.map(format => buildReleaseDownload(approved, revision, format))).toEqual(downloads);
  });

  it("flattens known nodes and adjacent link fragments to plain text without losing destinations", () => {
    const href = "https://example.test/watch?part=1#preview";
    expect(serializeReleaseDescription(doc(
      paragraph(text("Watch "), link("the ", href), link("film", href), { type: "hardBreak" }, link(href, href)),
      { type: "paragraph" }, paragraph(text("Credits")),
    ))).toBe(`Watch the film (${href})\n${href}\n\nCredits`);
    expect(serializeReleaseDescription(doc(paragraph(text("<caption>"))))).toBe("<caption>");
  });

  it.each([
    { type: "doc", content: [null] },
    doc({ type: "heading", content: [text("Heading")] }),
    doc(paragraph({ type: "image", attrs: { src: "https://example.test/image" } })),
    doc(paragraph({ ...text("extra"), attrs: {} })),
    doc(paragraph({ ...text("non-allowed mark"), marks: [{ type: "italic" }] })),
    doc(paragraph({ ...text("extra attr"), marks: [{ type: "link", attrs: { href: "https://example.test/", target: "_blank" } }] })),
    doc(paragraph(link("file", "file:///example"))),
    doc(paragraph(link("reference", "//example.test/"))),
    doc(paragraph(link("email", "mailto:name@example.test"))),
    doc(paragraph(link("userinfo", "https://name@example.test/"))),
    doc(paragraph(link("invalid URL", "https://"))),
    doc(paragraph(text("null\0byte"))),
  ])("rejects malformed/non-allowlisted document %j", input => {
    expect(releaseDescriptionDocument.safeParse(input).success).toBe(false);
    expect(serializeReleaseDescription(input)).toBeNull();
  });

  it("rejects over-budget structure, text, and expanded export without truncation", () => {
    const limits = descriptionDocumentLimits;
    expect(serializeReleaseDescription(readLegacyReleaseDescription("x".repeat(limits.textUnits)))).toHaveLength(limits.textUnits);
    expect(readLegacyReleaseDescription("x".repeat(limits.textUnits + 1))).toBeNull();
    expect(serializeReleaseDescription(doc(...Array.from({ length: limits.blocks + 1 }, () => paragraph())))).toBeNull();
    const tooManyInOne = paragraph(...Array.from({ length: limits.inlinePerBlock + 1 }, () => text("a")));
    expect(serializeReleaseDescription(doc(tooManyInOne))).toBeNull();
    const manyNodes = Array.from({ length: 5 }, () => paragraph(...Array.from({ length: limits.inlinePerBlock }, () => text("a"))));
    expect(serializeReleaseDescription(doc(...manyNodes))).toBeNull();
    const longUrl = "https://example.test/" + "a".repeat(2_000);
    const expanded = Array.from({ length: 6 }, () => paragraph(link("Watch", longUrl)));
    expect(serializeReleaseDescription(doc(...expanded))).toBeNull();
  });
});
