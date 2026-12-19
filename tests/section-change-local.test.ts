import { describe, expect, it } from "vitest";
import { changeSectionLock, planSectionReplacement, type ReleaseSection } from "@/services/generation/section-change";

const id = (n: number) => "00000000-0000-4000-8000-" + String(n).padStart(12, "0");
const owner = { scope: "guest", id: id(1) } as const;
const intent = (section: ReleaseSection, expectedRevision = id(4)) => ({ section, expectedRevision, requestId: id(6) });
const candidate = (section: ReleaseSection, value: string) => ({ requestId: id(6), section, value });

function edition(locks: ReleaseSection[] = []) {
  return {
    session: owner,
    project: { id: id(2), owner, revision: id(3) },
    kit: { id: id(5), projectId: id(2), contextVersion: 1, inputRevision: id(3), locks },
    draft: {
      schemaVersion: 1, revision: id(4), approvedRevision: id(4), selectedTitle: "curiosity",
      titles: {
        cinematic: "The Night Tram", emotional: "The Last Stop", curiosity: "Who Left the Light On?",
        discovery: "Notes From the Tram", minimalist: "End of the Line",
      },
      description: "A passenger spots a light.\n\nA quiet film after dark.",
      hashtags: "#NightTram #ShortFilm",
      tags: "night tram\nshort film",
    },
  };
}

describe("local AC-024 section-change proposals (no dispatch)", () => {
  it("rotates revision and clears approval for real lock and unlock, but not idempotent changes", () => {
    const before = edition(["tags"]);
    const action = { section: "titles", expectedRevision: before.draft.revision, locked: true };
    const lock = changeSectionLock(before, action, id(7));
    expect(lock).toEqual({
      status: "proposed", expectedRevision: id(4), locks: ["tags", "titles"],
      draft: { ...before.draft, revision: id(7), approvedRevision: null },
    });
    if (lock.status !== "proposed") throw new Error("Expected an owned lock proposal");
    const current = { ...before, draft: lock.draft, kit: { ...before.kit, locks: lock.locks } };
    expect(changeSectionLock(current, action, id(8))).toEqual({ status: "stale" });
    expect(changeSectionLock(current, { ...action, expectedRevision: id(7) }, id(8))).toEqual({ status: "unchanged" });
    expect(changeSectionLock(current, { ...action, expectedRevision: id(7), locked: false }, id(8))).toEqual({
      status: "proposed", expectedRevision: id(7), locks: ["tags"],
      draft: { ...before.draft, revision: id(8), approvedRevision: null },
    });
    expect(before).toEqual(edition(["tags"]));
  });

  it("changes only the requested description and refuses a replay against the new edition", () => {
    const before = edition(["titles", "tags"]);
    const plan = planSectionReplacement(before, intent("descriptionDoc"));
    expect(plan.status).toBe("ready");
    if (plan.status !== "ready") throw new Error("Expected an owned unlocked description plan");
    const reply = candidate("descriptionDoc", "An empty tram stops under one streetlight.");
    const next = plan.reconcile(before, reply, id(7));
    expect(next).toEqual({
      status: "proposed", expectedRevision: id(4), locks: ["titles", "tags"],
      draft: { ...before.draft, description: reply.value, revision: id(7), approvedRevision: null },
    });
    if (next.status !== "proposed") throw new Error("Expected a description proposal");
    expect(plan.reconcile({ ...before, draft: next.draft }, reply, id(8))).toEqual({ status: "stale" });
    expect(before).toEqual(edition(["titles", "tags"]));
  });

  it("replaces only the selected title and refuses duplicate titles, malformed metadata and wrong requests", () => {
    const before = edition();
    const plan = planSectionReplacement(before, intent("titles"));
    if (plan.status !== "ready") throw new Error("Expected an owned unlocked title plan");
    const reply = candidate("titles", "A Light at the Last Stop");
    expect(plan.reconcile(before, reply, id(7))).toEqual({
      status: "proposed", expectedRevision: id(4), locks: [],
      draft: { ...before.draft, revision: id(7), approvedRevision: null,
        titles: { ...before.draft.titles, curiosity: reply.value } },
    });
    expect(plan.reconcile(before, candidate("titles", "  " + before.draft.titles.curiosity + "  "), id(7)))
      .toEqual({ status: "unchanged" });
    for (const value of ["the last stop ", "<script>", "x".repeat(101), "line one\nline two", "   "]) {
      expect(plan.reconcile(before, candidate("titles", value), id(7))).toEqual({ status: "invalid" });
    }
    expect(plan.reconcile(before, { ...reply, requestId: id(9) }, id(7))).toEqual({ status: "invalid" });
    expect(plan.reconcile(before, candidate("descriptionDoc", reply.value), id(7))).toEqual({ status: "invalid" });
    expect(plan.reconcile(before, { ...reply, approvedRevision: id(4) }, id(7))).toEqual({ status: "invalid" });
    expect(plan.reconcile(before, reply, id(4))).toEqual({ status: "invalid" });
  });

  it("compares normalized public text and rejects unowned, stale and locked plans before a candidate is processed", () => {
    const before = edition(["tags"]);
    const request = intent("descriptionDoc");
    const plan = planSectionReplacement(before, request);
    if (plan.status !== "ready") throw new Error("Expected an owned unlocked description plan");
    expect(plan.reconcile(before, candidate("descriptionDoc", "  " + before.draft.description.replaceAll("\n", "\r\n") + " "), id(7)))
      .toEqual({ status: "unchanged" });
    expect(planSectionReplacement({ ...before, session: { ...owner, id: id(9) } }, request)).toEqual({ status: "invalid" });
    expect(planSectionReplacement({ ...before, session: undefined }, request)).toEqual({ status: "invalid" });
    expect(planSectionReplacement(before, intent("descriptionDoc", id(9)))).toEqual({ status: "stale" });
    expect(planSectionReplacement(before, intent("tags"))).toEqual({ status: "locked" });
    const validAnswer = candidate("descriptionDoc", "Do not overwrite a changed edition.");
    for (const fresh of [
      { ...before, draft: { ...before.draft, description: "Edited while waiting." } },
      { ...before, draft: { ...before.draft, revision: id(7), approvedRevision: null } },
      { ...before, kit: { ...before.kit, locks: ["tags", "descriptionDoc"] } },
      { ...before, kit: { ...before.kit, contextVersion: 2 } },
      { ...before, project: { ...before.project, revision: id(8) } },
    ]) {
      expect(plan.reconcile(fresh, validAnswer, id(9))).toEqual({ status: "stale" });
    }
  });
});
