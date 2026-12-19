import { describe, expect, it } from "vitest";
import {
  inspectLocalReviewPhrases, localReviewPhraseLimits, parseLocalReviewPhrases, validateLocalReviewPhraseArray,
} from "@/services/local-review-phrases";

const blank = { title: "", description: "", hashtags: [], tags: [] };
const finding = (field: string) => ({ field, severity: "advisory", code: "private-literal-match" });

describe("private local review phrase evidence", () => {
  it("aggregates by public field once, in stable order, and returns no private detail", () => {
    const phrase = "Synthetic unreleased ending";
    const other = "PRIVATE-SOURCE-CANARY";
    const report = inspectLocalReviewPhrases({
      title: "About " + phrase,
      description: [other, phrase, other].join("\n"),
      hashtags: ["#Film", "#" + other, "#" + other],
      tags: ["opening", phrase, phrase],
    }, [other, phrase, phrase, "  " + phrase + "  "]);
    expect(report).toEqual({ coverage: "complete", findings: [
      finding("title"), finding("description"), finding("hashtags"), finding("tags"),
    ] });
    expect(JSON.stringify(report)).not.toContain(phrase);
    expect(JSON.stringify(report)).not.toContain(other);
  });

  it("matches canonical NFC spellings exactly without case-folding, word joining or semantic guesses", () => {
    const report = inspectLocalReviewPhrases({
      title: "Cafe\u0301 at dawn",
      description: "CAFÉ by the sea two words",
      hashtags: ["#two", "words"],
      tags: ["two", "words", "new ending", "a punctuation-free secret"],
    }, [" Café ", "two words", "alternate ending", "punctuation free"]);
    expect(report).toEqual({ coverage: "complete", findings: [finding("title"), finding("description")] });
    expect(inspectLocalReviewPhrases({ ...blank, description: "CAFÉ" }, ["Café"]).findings).toEqual([]);
    expect(inspectLocalReviewPhrases({ ...blank, title: "two", description: "words", tags: ["two", "words"] },
      ["two words"]).findings).toEqual([]);
  });

  it("bounds raw declaration count, phrase length and total by Unicode code points", () => {
    const max = localReviewPhraseLimits.phraseCodePoints;
    const atLimit = "🟦".repeat(max);
    const overLimit = "🟥".repeat(max + 1);
    expect(inspectLocalReviewPhrases({ ...blank, title: atLimit, description: overLimit }, [atLimit, overLimit]))
      .toEqual({ coverage: "partial", findings: [finding("title")] });

    const fillsTotal = Array.from({ length: localReviewPhraseLimits.totalCodePoints / max },
      (_, index) => String(index).padEnd(max, "x"));
    const candidate = { ...blank, title: fillsTotal[0]!, description: "not within budget" };
    expect(inspectLocalReviewPhrases(candidate, [...fillsTotal, fillsTotal[0]])).toEqual({
      coverage: "complete", findings: [finding("title")],
    });
    expect(inspectLocalReviewPhrases(candidate, [...fillsTotal, "not within budget"])).toEqual({
      coverage: "partial", findings: [finding("title")],
    });

    const fillsCount = Array.from({ length: localReviewPhraseLimits.count }, (_, index) => "phrase-" + index);
    expect(inspectLocalReviewPhrases({ ...blank, tags: ["after count capacity"] }, [...fillsCount, "after count capacity"]))
      .toEqual({ coverage: "partial", findings: [] });
  });

  it("distinguishes missing or empty declarations from invalid legacy entries without suppressing usable checks", () => {
    expect(inspectLocalReviewPhrases(blank, undefined)).toEqual({ coverage: "complete", findings: [] });
    expect(inspectLocalReviewPhrases(blank, [" ", ""])).toEqual({ coverage: "complete", findings: [] });
    expect(inspectLocalReviewPhrases(blank, "not an array")).toEqual({ coverage: "partial", findings: [] });
    expect(inspectLocalReviewPhrases({ ...blank, description: "usable private marker" },
      ["line\nbreak", "\ud800", {}, "usable private marker"]))
      .toEqual({ coverage: "partial", findings: [finding("description")] });
  });
});

describe("new private phrase submissions", () => {
  it("normalizes CRLF and canonical duplicates in declaration order, allowing an explicit clear", () => {
    expect(parseLocalReviewPhrases("  First phrase  \r\n\r\nCafe\u0301\nCafé\r\nآخر\n"))
      .toEqual({ ok: true, phrases: ["First phrase", "Café", "آخر"] });
    expect(parseLocalReviewPhrases(" \r\n\n ")).toEqual({ ok: true, phrases: [] });
    expect(validateLocalReviewPhraseArray([])).toEqual({ ok: true, phrases: [] });
    expect(validateLocalReviewPhraseArray(["  Café ", "Cafe\u0301"])).toEqual({ ok: true, phrases: ["Café"] });
  });

  it("rejects the whole new submission at each independent boundary without echoing a private value", () => {
    const { count, phraseCodePoints, totalCodePoints, sourceUnits } = localReviewPhraseLimits;
    expect(parseLocalReviewPhrases(" ".repeat(sourceUnits))).toEqual({ ok: true, phrases: [] });
    expect(parseLocalReviewPhrases(" ".repeat(sourceUnits + 1))).toEqual({ ok: false, code: "input-size" });
    expect(parseLocalReviewPhrases(["🟦".repeat(phraseCodePoints), "still fits"].join("\n")).ok).toBe(true);
    expect(parseLocalReviewPhrases(["valid", "🟦".repeat(phraseCodePoints + 1)].join("\n")))
      .toEqual({ ok: false, code: "phrase-size" });
    const many = Array.from({ length: count }, (_, index) => "short-" + index);
    expect(parseLocalReviewPhrases([...many, many[0]].join("\n")).ok).toBe(true);
    expect(parseLocalReviewPhrases([...many, "one more"].join("\n"))).toEqual({ ok: false, code: "too-many" });
    const fillsTotal = Array.from({ length: totalCodePoints / phraseCodePoints },
      (_, index) => String(index).padEnd(phraseCodePoints, "x"));
    expect(parseLocalReviewPhrases(fillsTotal.join("\n")).ok).toBe(true);
    expect(parseLocalReviewPhrases([...fillsTotal, "one more"].join("\n"))).toEqual({ ok: false, code: "total-size" });
    for (const malformed of ["two\rphrases", "two\twords", "invalid \ud800"]) {
      expect(parseLocalReviewPhrases("private canary\n" + malformed)).toEqual({ ok: false, code: "invalid-characters" });
    }
    expect(validateLocalReviewPhraseArray(["private canary", "two\nlines"]))
      .toEqual({ ok: false, code: "invalid-characters" });
    expect(validateLocalReviewPhraseArray(["private canary", {}])).toEqual({ ok: false, code: "invalid-characters" });
    expect(validateLocalReviewPhraseArray([...many, "extra"])).toEqual({ ok: false, code: "too-many" });
    expect(validateLocalReviewPhraseArray([" ".repeat(sourceUnits + 1)])).toEqual({ ok: false, code: "input-size" });
  });
});
