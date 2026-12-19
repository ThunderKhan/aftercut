import { describe, expect, it } from "vitest";
import { buildApprovedCandidateCsv } from "@/services/release-candidate-csv";

const revision = "00000000-0000-4000-8000-000000000002";
const stale = "00000000-0000-4000-8000-000000000003";
const projection = {
  schemaVersion: 1, scope: "approved-title-candidates", revision, approvedRevision: revision,
  candidates: [
    { strategy: "cinematic", title: 'कागज़ की नाव, "Take 2"' },
    { strategy: "emotional", title: "Pause\r\nThen listen" },
    { strategy: "curiosity", title: "रात का Map\nAn open question?" },
    { strategy: "discovery", title: "Ce matin, le film" },
    { strategy: "minimalist", title: "Breath 🎬" },
  ],
} as const;

// Standalone test reader scans text, separator and record boundaries without
// depending on the service, treating escaped delimiters as literal cell data.
function readRecords(input: string): string[][] {
  return Array.from(input.matchAll(/(?:^|\r\n)((?:[^",\r\n]+|"(?:[^"]|"")*")(?:,(?:[^",\r\n]+|"(?:[^"]|"")*"))*)(?=\r\n)/gu), record =>
    Array.from(record[1]!.matchAll(/(?:^|,)(?:"((?:[^"]|"")*)"|([^",\r\n]+))/gu), field =>
      field[1]?.replaceAll('""', '"') ?? field[2]!,
    ),
  );
}

describe("AC-050 disconnected approved candidate CSV", () => {
  it("round-trips the version-scoped multilingual candidates with an independent reader", () => {
    const csv = buildApprovedCandidateCsv(projection, revision);
    expect(csv?.mimeType).toBe("text/csv;charset=utf-8");
    const bytes = new TextEncoder().encode(csv!.content);
    const data = new TextDecoder("utf-8", { fatal: true }).decode(bytes);
    expect(data).toMatch(/\r\n$/u);
    expect(readRecords(data)).toEqual([
      ["strategy", "title"],
      ...projection.candidates.map(({ strategy, title }) => [strategy, title]),
    ]);
    expect(data).not.toContain(revision);
  });

  it.each(["=1+2", '   +SUM(1,2)', "-1+2", "@SUM(A1:A2)", "＠T", " ＝1", "−5", "'=2+2",
    "\u200B=2", "\uFEFF=2", "\tTitle", "\nTitle", "A subtitle\r@B", "A subtitle\n =2+2"])(
    "refuses spreadsheet-risk value %j without silently changing it", title => {
      expect(buildApprovedCandidateCsv({
        ...projection, candidates: [{ ...projection.candidates[0], title }, ...projection.candidates.slice(1)],
      }, revision)).toBeNull();
    },
  );

  it("refuses missing/wrong candidate scope, unexpected private fields and stale approval", () => {
    const [first, ...rest] = projection.candidates;
    for (const input of [
      { ...projection, scope: undefined }, { ...projection, scope: "approved-selected-title" },
      { ...projection, approvedRevision: null }, { ...projection, approvedRevision: stale },
      { ...projection, schemaVersion: 2 }, { ...projection, privateBrief: "LOCAL_TEST_CANARY" },
      { ...projection, candidates: [{ ...first, rationale: "LOCAL_TEST_CANARY" }, ...rest] },
      { ...projection, candidates: [{ ...first, credential: "LOCAL_TEST_CANARY" }, ...rest] },
      { ...projection, candidates: [{ ...first, strategy: "unknown" }, ...rest] },
      { ...projection, candidates: [first, first, ...rest.slice(1)] },
      { ...projection, candidates: rest }, { ...projection, candidates: [...projection.candidates, first] },
    ]) expect(buildApprovedCandidateCsv(input, revision)).toBeNull();
    expect(buildApprovedCandidateCsv(projection, stale)).toBeNull();
    expect(buildApprovedCandidateCsv(projection, undefined)).toBeNull();
  });
});
