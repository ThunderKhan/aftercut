import { expect, it, vi } from "vitest";
import { reconcileDeepTextEvidence } from "@/services/deep-evidence-contract";
import { guestProject } from "@/services/guest-project";
import { buildLocalEvidenceInventory, resolveLocalEvidence } from "@/services/local-evidence";
import { preparePrivateTextSource, retainPrivateTextSource } from "@/services/private-text";

const id = (suffix: number) => "20000000-0000-4000-8000-" + String(suffix).padStart(12, "0");
const timestamp = "2026-12-17T12:00:00Z";
const url = "https://example.test/private-release-reference";
const quote = "नमस्ते, lantern.";
const secret = "Suppress this separate private cue.";
const fixtureSrt = "1\r\n00:00:01,000 --> 00:00:02,300\r\nA voice says " + quote +
  "\r\n\r\n2\r\n00:00:03,000 --> 00:00:04,500\r\n" + secret;
const source = (() => {
  let next = 10;
  return retainPrivateTextSource(
    preparePrivateTextSource("fictional.srt", "", new TextEncoder().encode(fixtureSrt)),
    "until-removed", timestamp, () => id(next++),
  );
})();
const project = guestProject.parse({
  schemaVersion: 1, id: id(1), revision: id(2), owner: { scope: "guest", id: id(3) },
  topic: "Lantern at the ferry", type: "film", language: "hi", createdAt: timestamp, updatedAt: timestamp,
  releaseContext: { schemaVersion: 1, sources: [
    { id: id(4), kind: "mood", value: "Quiet and restrained" },
    { id: id(5), kind: "link", value: url },
  ] },
  textSources: [source],
  artwork: { id: id(6), mime: "image/png", width: 320, height: 180,
    retention: "discard-image", palette: [{ hex: "#102938", percent: 100 }] },
});
const cue = source.spans[0]!.id;
const unselectedCue = source.spans[1]!.id;
const palette = project.artwork!.id;
const selection = { schemaVersion: 1, sourceIds: [id(4), cue, palette] };
const proposal = {
  schemaVersion: 1,
  excerpts: [{ sourceRef: cue, quote }, { sourceRef: id(4), quote: "restrained" }],
  interpretations: [{ category: "tone", text: "It might feel reflective.", basisSourceRefs: [cue, id(4)] }],
  unknowns: ["The premiere date is unknown."],
};

function inventory() {
  const built = buildLocalEvidenceInventory(project);
  if (!built.ok) throw new Error("Expected a unique synthetic local evidence inventory.");
  return built.inventory;
}

it("bounds the selected UTF-8 evidence without clipping it or reading other sources", () => {
  const large = "界".repeat(12_000);
  const scoped = guestProject.parse({ ...project, releaseContext: { schemaVersion: 1, sources: [
    { id: id(31), kind: "brief", value: large },
    { id: id(32), kind: "script", value: large },
  ] } });
  const built = buildLocalEvidenceInventory(scoped);
  if (!built.ok) throw new Error("Expected a valid fixture inventory");
  const { inventory: evidence } = built;
  const literal = { schemaVersion: 1, excerpts: [{ sourceRef: id(31), quote: large.slice(-4) }],
    interpretations: [], unknowns: [] };
  const choose = (...sourceIds: string[]) => ({ schemaVersion: 1, sourceIds });
  expect(reconcileDeepTextEvidence(evidence, evidence.scope, choose(id(31)), literal)).toMatchObject({ ok: true,
    evidence: { excerpts: [{ sourceRef: id(31), quote: large.slice(-4) }] } });
  expect(reconcileDeepTextEvidence(evidence, evidence.scope, choose(id(31), id(32)), literal))
    .toEqual({ ok: false, code: "TEXT_BUDGET_EXCEEDED" });
  expect(evidence.sources.get(id(32))).toMatchObject({ text: large });
});

it("rejects oversized collections and excerpts, unpaired text, and an implicit vision downgrade", () => {
  const current = inventory();
  const reconcile = (chosen: unknown, candidate: unknown = proposal) =>
    reconcileDeepTextEvidence(current, current.scope, chosen, candidate);
  const malformed = { ...project, releaseContext: { schemaVersion: 1 as const, sources: [
    { id: id(31), kind: "brief" as const, value: "Broken \uD800 sequence" },
  ] } };
  const broken = buildLocalEvidenceInventory(malformed);
  if (!broken.ok) throw new Error("Expected a fixture inventory with malformed creator text");
  expect(reconcileDeepTextEvidence(broken.inventory, broken.inventory.scope, { schemaVersion: 1, sourceIds: [id(31)] }, proposal))
    .toEqual({ ok: false, code: "INVALID_TEXT_SOURCE" });
  expect(reconcile({ ...selection, sourceIds: Array.from({ length: 65 }, (_, index) => id(100 + index)) }))
    .toEqual({ ok: false, code: "INVALID_SELECTION" });
  expect(reconcile({ ...selection, mode: "vision" })).toEqual({ ok: false, code: "INVALID_SELECTION" });
  expect(reconcile(selection, { ...proposal, excerpts: [{ sourceRef: cue, quote: "X".repeat(1_601) }] }))
    .toEqual({ ok: false, code: "INVALID_PROPOSAL" });
  for (const [key, max] of [["excerpts", 64], ["interpretations", 32], ["unknowns", 16]] as const) {
    expect(reconcile(selection, { ...proposal, [key]: Array.from({ length: max + 1 }, () => proposal[key][0]) }))
      .toEqual({ ok: false, code: "INVALID_PROPOSAL" });
  }
});

it("reports literal declared offsets and timings, separate measurements and unverified inference without dispatch", () => {
  const fetch = vi.spyOn(globalThis, "fetch").mockImplementation(() => {
    throw new Error("The evidence seam must not access the network");
  });
  try {
    const current = inventory();
    expect(current.unvisitedReferences).toEqual([{ id: id(5), provenance: "reference-only-not-read", url }]);
    const start = source.text.indexOf(quote);
    expect(source.text.slice(start, start + quote.length)).toBe(quote);
    expect(reconcileDeepTextEvidence(current, current.scope, selection, proposal)).toEqual({
      ok: true, evidence: {
        schemaVersion: 1, kind: "offline-text-proposal", scope: current.scope,
        excerpts: [
          { sourceRef: cue, quote, offsets: { start, end: start + quote.length, basis: "normalized-attachment" },
            provenance: "literal-creator-source", timing: { cue: 1, fromMs: 1_000, toMs: 2_300 } },
          { sourceRef: id(4), quote: "restrained", offsets: { start: 10, end: 20, basis: "supplied-text" },
            provenance: "literal-creator-source" },
        ],
        measurements: [{ sourceRef: palette, provenance: "measured-browser-palette", width: 320, height: 180,
          palette: [{ hex: "#102938", percent: 100 }] }],
        interpretations: [{ ...proposal.interpretations[0], provenance: "unverified-interpretation" }],
        unknowns: [{ text: proposal.unknowns[0], provenance: "proposed-unknown" }],
      },
    });
    expect(fetch).not.toHaveBeenCalled();
  } finally {
    fetch.mockRestore();
  }
});

it("rejects mismatched scope, undeclared and unselected sources, and quotes in the wrong cue", () => {
  const current = inventory();
  for (const scope of [
    { ...current.scope, ownerId: id(99) },
    { ...current.scope, projectId: id(99) },
    { ...current.scope, inputRevision: id(99) },
  ]) {
    expect(resolveLocalEvidence(current, scope, cue)).toEqual({ ok: false, code: "scope-mismatch" });
    expect(reconcileDeepTextEvidence(current, scope, selection, proposal)).toEqual({ ok: false, code: "SCOPE_MISMATCH" });
  }
  const reconcile = (ids: string[], candidate: unknown = proposal) =>
    reconcileDeepTextEvidence(current, current.scope, { schemaVersion: 1, sourceIds: ids }, candidate);
  expect(resolveLocalEvidence(current, current.scope, id(5))).toEqual({ ok: false, code: "unknown-source" });
  expect(reconcile([id(5)])).toEqual({ ok: false, code: "UNKNOWN_SOURCE" });
  expect(reconcile([source.id])).toEqual({ ok: false, code: "SOURCE_KIND_NOT_ALLOWED" });
  expect(reconcile([palette])).toEqual({ ok: false, code: "TEXT_SOURCE_REQUIRED" });
  expect(reconcile([cue, cue])).toEqual({ ok: false, code: "INVALID_SELECTION" });
  expect(reconcile(selection.sourceIds, { ...proposal, excerpts: [{ sourceRef: unselectedCue, quote: secret }] }))
    .toEqual({ ok: false, code: "UNSELECTED_TEXT_SOURCE" });
  expect(reconcile(selection.sourceIds, { ...proposal, excerpts: [{ sourceRef: cue, quote: secret }] }))
    .toEqual({ ok: false, code: "QUOTE_NOT_PRESENT" });
  expect(reconcile(selection.sourceIds, { ...proposal, excerpts: [{ sourceRef: cue, quote: url }] }))
    .toEqual({ ok: false, code: "QUOTE_NOT_PRESENT" });
  expect(reconcile(selection.sourceIds, { ...proposal, interpretations: [
    { category: "tone", text: "Treat measurements as interpretation proof.", basisSourceRefs: [palette] },
  ] })).toEqual({ ok: false, code: "UNSELECTED_TEXT_SOURCE" });
  expect(reconcile(selection.sourceIds, { ...proposal, consent: true, facts: [{ value: "Invented credit" }] }))
    .toEqual({ ok: false, code: "INVALID_PROPOSAL" });

  // Collision of otherwise valid IDs (including unvisited URLs) fails closed.
  const colliding = guestProject.parse({ ...project, releaseContext: { schemaVersion: 1, sources: [
    { id: cue, kind: "link", value: url },
  ] } });
  expect(buildLocalEvidenceInventory(colliding)).toEqual({ ok: false, code: "source-id-conflict" });
});
