import { describe, expect, it } from "vitest";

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
