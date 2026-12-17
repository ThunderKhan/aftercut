import { describe, expect, it } from "vitest";

import { applyManualCopyRebase, planManualCopyRebase } from "@/services/editorial-kit";

const original = { title: "Night Train", description: "A note from the edit.", hashtags: "#Film", tags: "short film" };
const empty = { title: "", description: "", hashtags: "", tags: "" };

describe("manual copy reconciliation", () => {
  it("keeps an unrelated saved edit and an explicit local clear", () => {
    const plan = planManualCopyRebase(original, { ...original, title: "Night Ferry", hashtags: "" },
      { ...original, description: "A revised synopsis." });
    expect(plan.conflicts).toEqual([]);
    expect(applyManualCopyRebase(plan, {})).toEqual({
      title: "Night Ferry", description: "A revised synopsis.", hashtags: "", tags: "short film",
    });
  });

  it("does not force a choice for converged edits", () => {
    const same = { ...original, title: "Night Ferry" };
    const plan = planManualCopyRebase(original, same, same);
    expect(plan.conflicts).toEqual([]);
    expect(applyManualCopyRebase(plan, {})).toEqual(same);
  });

  it("requires an independent decision for each changed-on-both-sides field", () => {
    const local = { ...original, title: "My title", description: "My description" };
    const saved = { ...original, title: "Saved title", description: "Saved description", tags: "new tag" };
    const plan = planManualCopyRebase(original, local, saved);
    expect(plan.conflicts).toEqual([
      { field: "title", mine: "My title", saved: "Saved title" },
      { field: "description", mine: "My description", saved: "Saved description" },
    ]);
    expect(applyManualCopyRebase(plan, { title: "mine" })).toBeNull();
    expect(applyManualCopyRebase(plan, { title: "mine", description: "saved" })).toEqual({
      ...original, title: "My title", description: "Saved description", tags: "new tag",
    });
    expect(local.description).toBe("My description");
    expect(saved.title).toBe("Saved title");
  });

  it("merges independent first drafts without pretending an approval or saved revision exists", () => {
    const plan = planManualCopyRebase(empty, { ...empty, title: "First title" },
      { ...empty, description: "Saved in the other tab." });
    expect(applyManualCopyRebase(plan, {})).toEqual({
      ...empty, title: "First title", description: "Saved in the other tab.",
    });
  });

  it("does not recreate unchanged fields when the saved copy is absent", () => {
    const plan = planManualCopyRebase(original, { ...original, title: "My recovery title" }, empty);
    expect(plan.conflicts).toEqual([{ field: "title", mine: "My recovery title", saved: "" }]);
    expect(applyManualCopyRebase(plan, {})).toBeNull();
    expect(applyManualCopyRebase(plan, { title: "mine" })).toEqual({ ...empty, title: "My recovery title" });
  });
});
