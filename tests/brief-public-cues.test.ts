import { describe, expect, it } from "vitest";

import { byokModel, byokProvider, byokRequest } from "@/services/generation/byok-quick";
import { appendBriefPublicCue, briefImageColorCue, briefReferenceExcerpt } from "@/services/generation/brief-public-cues";

describe("reference cues in the explicitly reviewed public topic", () => {
  it("summarizes different stills as color codes without image bytes or filenames", () => {
    expect(briefImageColorCue(["#102938", "#012345", "#012345", "fictional-name.jpg", "#987ABC", "#13579B"]))
      .toBe("Image colors: #102938, #012345, #987ABC");
    expect(briefImageColorCue(["fixture.jpg"])).toBeNull();
  });

  it("offers one whole short line without selecting the file, hidden continuation, URLs or controls", () => {
    expect(briefReferenceExcerpt("\r\nA quiet ferry at blue hour.\r\nThis private continuation must never be forwarded.")).toBe("A quiet ferry at blue hour.");
    expect(briefReferenceExcerpt("https://example.test\nA different line")).toBeNull();
    expect(briefReferenceExcerpt("<em>private</em>")).toBeNull();
    expect(briefReferenceExcerpt("Hidden \u202Etext")).toBeNull();
    expect(briefReferenceExcerpt("x".repeat(101))).toBeNull();
  });

  it("limits what can be added while keeping the rest of the request text-only and consent-gated", () => {
    const cue = "Reference excerpt: A quiet ferry at blue hour.";
    const result = appendBriefPublicCue("Night Ferry", cue);
    expect(result).toEqual({ ok: true, topic: "Night Ferry · " + cue });
    expect(appendBriefPublicCue("x".repeat(279), cue)).toEqual({ ok: false, reason: "length" });
    expect(appendBriefPublicCue("", cue)).toEqual({ ok: false, reason: "topic" });
    expect(appendBriefPublicCue("Night Ferry · " + cue, cue)).toEqual({ ok: false, reason: "duplicate" });
    if (!result.ok) throw new Error("Valid public cue expected");
    const request = { schemaVersion: 2, consent: true, profileRevision: "c".repeat(64),
      input: { topic: result.topic, type: "film", language: "en" },
      selection: { provider: byokProvider, model: byokModel },
      credential: { source: "once", key: "synthetic" + "-review-fixture" } };
    expect(byokRequest.parse(request).input).toEqual(request.input);
    expect(byokRequest.safeParse({ ...request, consent: false }).success).toBe(false);
    expect(byokRequest.safeParse({ ...request, input: { ...request.input, attachments: ["private file"] } }).success).toBe(false);
  });
});
