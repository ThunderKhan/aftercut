import { expect, it } from "vitest";
import {
  openDeepWorkflow, reconcileDeepStage, reserveDeepStage, reviewDeepGenome, validateDeepDraft,
  type DeepWorkflow,
} from "@/services/generation/deep-workflow";
import { namedModels } from "@/services/generation/provider-catalog";
import fixture from "./fixtures/release-result.v1.json";

const uuid = (suffix: number) => "10000000-0000-4000-8000-" + String(suffix).padStart(12, "0");
const now = Date.parse("2026-12-17T11:00:00Z");
const expires = "2026-12-17T11:01:00Z";
const runId = uuid(1);
const analysis = { runId, stage: "analysis", requestId: uuid(10) };
const generation = { runId, stage: "generation", requestId: uuid(11) };
const review = { runId, stage: "review", requestId: uuid(12) };
const retry = { ...review, requestId: uuid(13), retryConsent: "retry-undispatched-review" };
const scope = {
  accountId: uuid(2), projectId: fixture.kit.projectId, inputRevision: fixture.kit.inputRevision,
  selection: { provider: "groq", model: namedModels.groq.id }, policyRevision: "a".repeat(64),
};
const sourceIds = [uuid(3), uuid(4)];
const first = { contextId: fixture.context.id, version: 1, evidenceRevision: uuid(5) };
const edited = { ...first, version: 2 };
const draft = { kitId: fixture.kit.id, editorialRevision: uuid(6), generationId: fixture.generation.id };
const authority = {
  ...scope, eligibleTextSourceIds: sourceIds, authorizationExpiresAt: expires,
  capability: "qualified-deep-text-v1", costPolicy: "verified-no-charge",
};
const consent = {
  projectId: scope.projectId, inputRevision: scope.inputRevision, selection: scope.selection,
  policyRevision: scope.policyRevision, sourceIds, purpose: "send-selected-text-for-deep",
  mode: "pause-for-approval", stages: ["analysis", "generation", "review"],
};

// Synthetic receipts exercise only local state transitions. They confer no provider
// qualification, perform no dispatch and provide no runtime or cost evidence.
const authored = {
  ...fixture, requestId: generation.requestId,
  context: { ...fixture.context, approval: "approved", version: edited.version },
  kit: { ...fixture.kit, contextVersion: edited.version },
  generation: { ...fixture.generation, ...scope.selection, mode: "deep" },
};
type Transition = ReturnType<typeof reserveDeepStage>;
function next<P extends DeepWorkflow["phase"]>(result: Transition, phase: P) {
  expect(result).toMatchObject({ ok: true, next: { phase } });
  if (!result.ok || result.next.phase !== phase) throw new Error("Expected Deep phase " + phase);
  return result.next as Extract<DeepWorkflow, { phase: P }>;
}

function paused() {
  const open = next(openDeepWorkflow(authority, consent, runId, now), "analysis-ready");
  const reserved = next(reserveDeepStage(open, authority, analysis, now), "analysis-reserved");
  const analysisResult = { ...analysis, scope, result: "analysis-validated", genome: first, sourceIds };
  return {
    reserved, analysisResult,
    state: next(reconcileDeepStage(reserved, { ...authority, currentGenome: first }, analysisResult, now), "awaiting-genome-approval"),
  };
}

function preparedReview() {
  const { state } = paused();
  expect(reserveDeepStage(state, { ...authority, currentGenome: first }, generation, now))
    .toEqual({ ok: false, code: "wrong-stage" });
  const reworded = next(reviewDeepGenome(state, { ...authority, currentGenome: first }, {
    action: "edit", runId, from: first, to: edited,
  }, now), "awaiting-genome-approval");
  expect(reworded.genome).toEqual(edited);
  const editedAuthority = { ...authority, currentGenome: edited };
  expect(reviewDeepGenome(reworded, editedAuthority, { action: "approve", runId, from: first }, now))
    .toEqual({ ok: false, code: "stale" });
  const approved = next(reviewDeepGenome(reworded, editedAuthority, {
    action: "approve", runId, from: edited,
  }, now), "generation-ready");
  const reserved = next(reserveDeepStage(approved, editedAuthority, generation, now), "generation-reserved");
  const host = { ...editedAuthority, currentDraft: draft };
  const receipt = { ...generation, scope, result: "generated", draft, release: authored };
  expect(reconcileDeepStage(reserved, host, {
    ...receipt,
    release: { ...authored, context: { ...authored.context, version: first.version },
      kit: { ...authored.kit, contextVersion: first.version } },
  }, now)).toEqual({ ok: false, code: "invalid-result" });
  return { host, state: next(reconcileDeepStage(reserved, host, receipt, now), "review-ready") };
}

it("binds an explicit edited Genome approval to Deep and validates the unchanged draft after the advisory", () => {
  const { state, host } = preparedReview();
  const reserved = next(reserveDeepStage(state, host, review, now), "review-reserved");
  const advisoryId = uuid(7);
  const receipt = { ...review, scope, result: "advisory-recorded", draft, advisoryId };
  expect(reconcileDeepStage(reserved, host, { ...receipt, replacement: "untrusted rewrite" }, now))
    .toEqual({ ok: false, code: "invalid" });
  const validation = next(reconcileDeepStage(reserved, host, receipt, now), "validation-ready");
  const approval = { runId, draft, release: authored };
  const longTitle = { ...authored.kit.titles[0]!, text: "X".repeat(300) };
  expect(validateDeepDraft(validation, host, {
    ...approval, release: { ...authored, kit: { ...authored.kit, selectedTitle: longTitle.strategy,
      titles: [longTitle, ...authored.kit.titles.slice(1)] } },
  }, now)).toEqual({ ok: false, code: "invalid-result" });
  expect(validateDeepDraft(validation, { ...host, currentDraft: { ...draft, editorialRevision: uuid(8) } }, approval, now))
    .toEqual({ ok: false, code: "stale" });
  const final = next(validateDeepDraft(validation, host, approval, now), "draft-ready");
  expect(final).toMatchObject({ draft, advisoryId, genome: { ...edited, decision: "approved" } });
  expect(final.attempts).toEqual([analysis, generation, review].map(({ stage, requestId }) => ({ stage, requestId })));
  expect(authored.kit.approval).toBe("draft");
  expect(final).not.toHaveProperty("release");
});

it("requires explicit continuous consent, rejects Quick or unrelated receipts, and still ends at a draft", () => {
  const continuous = { ...consent, mode: "continue-without-approval" };
  expect(openDeepWorkflow(authority, { ...continuous, stages: ["analysis", "generation"] }, runId, now))
    .toEqual({ ok: false, code: "invalid" });
  const state = next(openDeepWorkflow(authority, continuous, runId, now), "analysis-ready");
  const analysing = next(reserveDeepStage(state, authority, analysis, now), "analysis-reserved");
  const host = { ...authority, currentGenome: first, currentDraft: draft };
  const ready = next(reconcileDeepStage(analysing, host, {
    ...analysis, scope, result: "analysis-validated", genome: first, sourceIds,
  }, now), "generation-ready");
  expect(ready.genome.decision).toBe("continue-without-approval");
  expect(reviewDeepGenome(ready, host, { action: "approve", runId, from: first }, now))
    .toEqual({ ok: false, code: "wrong-stage" });
  const generating = next(reserveDeepStage(ready, host, generation, now), "generation-reserved");
  const continuousRelease = {
    ...authored, context: { ...authored.context, version: first.version, approval: "draft" },
    kit: { ...authored.kit, contextVersion: first.version },
  };
  const receipt = { ...generation, scope, result: "generated", draft, release: continuousRelease };
  expect(reconcileDeepStage(generating, host, { ...receipt, release: { ...continuousRelease,
    generation: { ...continuousRelease.generation, mode: "quick" } } }, now))
    .toEqual({ ok: false, code: "invalid-result" });
  expect(reconcileDeepStage(generating, host, { ...receipt, release: { ...continuousRelease,
    context: { ...continuousRelease.context, approval: "approved" } } }, now))
    .toEqual({ ok: false, code: "invalid-result" });
  const reviewReady = next(reconcileDeepStage(generating, host, receipt, now), "review-ready");
  const reviewing = next(reserveDeepStage(reviewReady, host, review, now), "review-reserved");
  const advisoryId = uuid(7);
  const check = next(reconcileDeepStage(reviewing, host, {
    ...review, scope, result: "advisory-recorded", draft, advisoryId,
  }, now), "validation-ready");
  expect(validateDeepDraft(check, host, { runId, draft, release: { ...continuousRelease, requestId: uuid(42) } }, now))
    .toEqual({ ok: false, code: "invalid-result" });
  const outcome = next(validateDeepDraft(check, host, { runId, draft, release: continuousRelease }, now), "draft-ready");
  expect(outcome.attempts.map(({ stage }) => stage)).toEqual(["analysis", "generation", "review"]);
  expect(outcome).toMatchObject({ draft, advisoryId, genome: { ...first, decision: "continue-without-approval" } });
  expect(continuousRelease.kit.approval).toBe("draft");
  expect(outcome).not.toHaveProperty("release");
});

it("refuses missing or stale host authority, source mismatches, expired state, and impossible lifecycle", () => {
  expect(openDeepWorkflow(undefined, consent, runId, now)).toEqual({ ok: false, code: "no-permission" });
  expect(openDeepWorkflow({ ...authority, costPolicy: "unverified" }, consent, runId, now))
    .toEqual({ ok: false, code: "no-permission" });
  expect(openDeepWorkflow(authority, { ...consent, sourceIds: [uuid(9)] }, runId, now))
    .toEqual({ ok: false, code: "stale" });
  const { reserved, analysisResult } = paused();
  const approvedHost = { ...authority, currentGenome: first };
  expect(reconcileDeepStage(reserved, { ...approvedHost, accountId: uuid(9) }, analysisResult, now))
    .toEqual({ ok: false, code: "stale" });
  expect(reconcileDeepStage(reserved, { ...approvedHost, eligibleTextSourceIds: sourceIds.slice(1) }, analysisResult, now))
    .toEqual({ ok: false, code: "stale" });
  expect(reconcileDeepStage(reserved, approvedHost, { ...analysisResult, sourceIds: [...sourceIds].reverse() }, now))
    .toEqual({ ok: false, code: "invalid-result" });
  expect(reconcileDeepStage(reserved, approvedHost, analysisResult, Date.parse(expires)))
    .toEqual({ ok: false, code: "no-permission" });
  expect(reconcileDeepStage(reserved, {
    ...approvedHost, authorizationExpiresAt: "2026-12-17T11:10:00Z",
  }, analysisResult, Date.parse(expires))).toEqual({ ok: false, code: "no-permission" });
  expect(reconcileDeepStage({ ...reserved, attempts: [] }, approvedHost, analysisResult, now))
    .toEqual({ ok: false, code: "invalid" });
  expect(reserveDeepStage(reserved, approvedHost, analysis, now)).toEqual({ ok: false, code: "duplicate" });
});

it("allows exactly one new explicit review retry after confirmed nondispatch without altering the draft", () => {
  const { state, host } = preparedReview();
  const reserved = next(reserveDeepStage(state, host, review, now), "review-reserved");
  const failed = next(reconcileDeepStage(reserved, host, {
    ...review, scope, result: "failed", reason: "not-dispatched",
  }, now), "review-failed");
  expect(failed.draft).toEqual(draft);
  expect(failed.genome).toEqual(state.genome);
  expect(reserveDeepStage(failed, host, generation, now)).toEqual({ ok: false, code: "duplicate" });
  expect(reserveDeepStage(failed, host, { ...review, requestId: retry.requestId }, now))
    .toEqual({ ok: false, code: "wrong-stage" });
  const retried = next(reserveDeepStage(failed, host, retry, now), "review-reserved");
  const exhausted = next(reconcileDeepStage(retried, host, {
    ...review, requestId: retry.requestId, scope, result: "failed", reason: "not-dispatched",
  }, now), "review-failed");
  expect(exhausted.draft).toEqual(draft);
  expect(exhausted.attempts).toHaveLength(4);
  expect(reserveDeepStage(exhausted, host, { ...retry, requestId: uuid(14) }, now))
    .toEqual({ ok: false, code: "wrong-stage" });
  expect(validateDeepDraft(exhausted, host, { runId, draft, release: authored }, now))
    .toEqual({ ok: false, code: "wrong-stage" });
});

it("does not authorize another model unit after uncertain review dispatch", () => {
  const { state, host } = preparedReview();
  const reserved = next(reserveDeepStage(state, host, review, now), "review-reserved");
  const failed = next(reconcileDeepStage(reserved, host, {
    ...review, scope, result: "failed", reason: "uncertain-dispatch",
  }, now), "review-failed");
  for (const stage of ["analysis", "generation", "review"] as const) {
    expect(reserveDeepStage(failed, host, { ...retry, stage }, now)).toEqual({ ok: false, code: "wrong-stage" });
  }
  expect(failed.draft).toEqual(draft);
});
