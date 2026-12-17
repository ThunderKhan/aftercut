import { z } from "zod";

import { providerSelection } from "@/services/generation/provider-catalog";
import { releaseResult } from "@/services/release-contract";
import { assessReleaseReadiness } from "@/services/release-readiness";

const id = z.uuid();
const policyRevision = z.string().regex(/^[a-f0-9]{64}$/u);
const provider = providerSelection.refine(selection => selection.provider !== "xai");
const stages = ["analysis", "generation", "review"] as const;
const stage = z.enum(stages);
const sourceIds = z.array(id).min(1).max(64).refine(ids => new Set(ids).size === ids.length);
const scope = z.strictObject({ accountId: id, projectId: id, inputRevision: id, selection: provider, policyRevision });
const mode = z.enum(["pause-for-approval", "continue-without-approval"]);
const genome = z.strictObject({ contextId: id, version: z.int().positive(), evidenceRevision: id });
const draft = z.strictObject({ kitId: id, editorialRevision: id, generationId: id });
const permit = scope.extend({
  eligibleTextSourceIds: sourceIds,
  authorizationExpiresAt: z.iso.datetime(),
  capability: z.literal("qualified-deep-text-v1"),
  costPolicy: z.literal("verified-no-charge"),
  currentGenome: genome.optional(),
  currentDraft: draft.optional(),
});
type Permit = z.infer<typeof permit>;

const consent = scope.omit({ accountId: true }).extend({
  sourceIds,
  mode,
  purpose: z.literal("send-selected-text-for-deep"),
  stages: z.tuple([z.literal("analysis"), z.literal("generation"), z.literal("review")]),
});
const attempt = z.strictObject({ stage, requestId: id });
const failure = z.enum(["not-dispatched", "uncertain-dispatch", "refused", "invalid-response"]);

const base = z.strictObject({
  schemaVersion: z.literal(1),
  id,
  scope,
  sourceIds,
  mode,
  authorizationExpiresAt: z.iso.datetime(),
  attempts: z.array(attempt).max(4).refine(rows => new Set(rows.map(row => row.requestId)).size === rows.length),
});
const approvedGenome = genome.extend({ decision: z.enum(["approved", "continue-without-approval"]) });
const release = { genome: approvedGenome, draft };
export const deepWorkflow = z.discriminatedUnion("phase", [
  base.extend({ phase: z.literal("analysis-ready") }),
  base.extend({ phase: z.literal("analysis-reserved") }),
  base.extend({ phase: z.literal("awaiting-genome-approval"), genome }),
  base.extend({ phase: z.literal("generation-ready"), genome: approvedGenome }),
  base.extend({ phase: z.literal("generation-reserved"), genome: approvedGenome }),
  base.extend({ phase: z.literal("review-ready"), ...release }),
  base.extend({ phase: z.literal("review-reserved"), ...release }),
  base.extend({ phase: z.literal("review-failed"), ...release, reason: failure }),
  base.extend({ phase: z.literal("validation-ready"), ...release, advisoryId: id }),
  base.extend({ phase: z.literal("draft-ready"), ...release, advisoryId: id }),
  base.extend({ phase: z.literal("blocked"), stage, reason: failure }),
]);
export type DeepWorkflow = z.infer<typeof deepWorkflow>;

function hasValidHistory(state: DeepWorkflow) {
  const history = state.attempts.map(item => item.stage).join(",");
  switch (state.phase) {
    case "analysis-ready": return history === "";
    case "analysis-reserved":
    case "awaiting-genome-approval":
    case "generation-ready": return history === "analysis";
    case "generation-reserved":
    case "review-ready": return history === "analysis,generation";
    case "review-reserved":
    case "review-failed":
    case "validation-ready":
    case "draft-ready": return history === "analysis,generation,review" || history === "analysis,generation,review,review";
    case "blocked": return state.stage === "analysis" ? history === "analysis" :
      state.stage === "generation" && history === "analysis,generation";
  }
}

function hasValidGenomeDecision(state: DeepWorkflow) {
  if (!("genome" in state) || !("decision" in state.genome)) {
    return state.phase !== "awaiting-genome-approval" || state.mode === "pause-for-approval";
  }
  return state.genome.decision === (state.mode === "pause-for-approval" ? "approved" : "continue-without-approval");
}

type DeniedCode = "invalid" | "stale" | "no-permission" | "wrong-stage" | "duplicate" | "invalid-result";
const denied = (code: DeniedCode) => ({ ok: false as const, code });
function propose(candidate: DeepWorkflow) {
  const checked = deepWorkflow.safeParse(candidate);
  return checked.success && hasValidHistory(checked.data) && hasValidGenomeDecision(checked.data)
    ? { ok: true as const, next: checked.data } : denied("invalid");
}
type Base = z.infer<typeof base>;
function common(state: DeepWorkflow): Base {
  return {
    schemaVersion: 1, id: state.id, scope: state.scope, sourceIds: state.sourceIds, mode: state.mode,
    authorizationExpiresAt: state.authorizationExpiresAt, attempts: state.attempts,
  };
}
function sameScope(a: z.infer<typeof scope>, b: z.infer<typeof scope>) {
  return a.accountId === b.accountId && a.projectId === b.projectId && a.inputRevision === b.inputRevision &&
    a.policyRevision === b.policyRevision && a.selection.provider === b.selection.provider && a.selection.model === b.selection.model;
}
function sameIds(a: readonly string[], b: readonly string[]) {
  return a.length === b.length && a.every((value, i) => value === b[i]);
}
function sameGenome(a: z.infer<typeof genome>, b: z.infer<typeof genome> | undefined) {
  return a.contextId === b?.contextId && a.evidenceRevision === b.evidenceRevision && a.version === b.version;
}
function sameDraft(a: z.infer<typeof draft>, b: z.infer<typeof draft> | undefined) {
  return a.kitId === b?.kitId && a.editorialRevision === b.editorialRevision && a.generationId === b.generationId;
}
function sourcesAllowed(selected: readonly string[], authority: Permit) {
  const allowed = new Set(authority.eligibleTextSourceIds);
  return selected.every(sourceId => allowed.has(sourceId));
}
function fresh(iso: string, now: number) {
  const expiry = Date.parse(iso);
  return Number.isFinite(expiry) && Number.isFinite(now) && now < expiry;
}
function current(raw: unknown, authorization: unknown, now: number) {
  const run = deepWorkflow.safeParse(raw);
  const host = permit.safeParse(authorization);
  if (!run.success || !hasValidHistory(run.data) || !hasValidGenomeDecision(run.data)) return denied("invalid");
  if (!host.success || !fresh(host.data.authorizationExpiresAt, now) ||
      !fresh(run.data.authorizationExpiresAt, now)) return denied("no-permission");
  if (!sameScope(run.data.scope, host.data) || !sourcesAllowed(run.data.sourceIds, host.data) ||
      ("genome" in run.data && !sameGenome(run.data.genome, host.data.currentGenome)) ||
      ("draft" in run.data && !sameDraft(run.data.draft, host.data.currentDraft))) return denied("stale");
  return { ok: true as const, state: run.data, host: host.data };
}

/**
 * The host supplies the verified account, project, eligible source IDs and a
 * qualified Deep capability for the exact authorized provider, never the form.
 * A record is not authority to send text. The caller must atomically persist
 * state transitions with an account/project/revision/phase check and reserve
 * the provider budget before dispatch. No route or provider calls live here.
 */
export function openDeepWorkflow(authorization: unknown, rawConsent: unknown, runId: string, now: number) {
  const trusted = permit.safeParse(authorization);
  const selected = consent.safeParse(rawConsent);
  if (!trusted.success || !fresh(trusted.data.authorizationExpiresAt, now)) {
    return denied("no-permission");
  }
  if (!selected.success || !id.safeParse(runId).success) return denied("invalid");

  const { accountId, projectId, inputRevision, selection, policyRevision, authorizationExpiresAt } = trusted.data;
  const pin = { accountId, projectId, inputRevision, selection, policyRevision };
  if (!sameScope(pin, { ...selected.data, accountId }) || !sourcesAllowed(selected.data.sourceIds, trusted.data)) {
    return denied("stale");
  }
  return propose({
    schemaVersion: 1, id: runId, scope: pin, sourceIds: selected.data.sourceIds, mode: selected.data.mode,
    attempts: [], authorizationExpiresAt, phase: "analysis-ready",
  });
}

const reserve = attempt.extend({ runId: id, retryConsent: z.literal("retry-undispatched-review").optional() });
export function reserveDeepStage(raw: unknown, authorization: unknown, command: unknown, now: number) {
  const checked = current(raw, authorization, now);
  if (!checked.ok) return checked;
  const request = reserve.safeParse(command);
  if (!request.success) return denied("invalid");
  const { state } = checked;
  const data = request.data;
  if (data.runId !== state.id) return denied("stale");
  if (state.attempts.some(row => row.requestId === data.requestId)) return denied("duplicate");
  if (state.attempts.length >= 4) return denied("wrong-stage");
  const commonNext = { ...common(state), attempts: [...state.attempts, { stage: data.stage, requestId: data.requestId }] };
  if (data.stage === "analysis" && data.retryConsent === undefined && state.phase === "analysis-ready" &&
      state.attempts.length === 0) {
    return propose({ ...commonNext, phase: "analysis-reserved" });
  }
  if (data.stage === "generation" && data.retryConsent === undefined && state.phase === "generation-ready" &&
      state.attempts.length === 1 && state.attempts[0]?.stage === "analysis" &&
      !(state.mode === "pause-for-approval" && state.genome.decision !== "approved")) {
    return propose({ ...commonNext, phase: "generation-reserved", genome: state.genome });
  }
  if (data.stage !== "review") return denied("wrong-stage");
  const firstReview = state.phase === "review-ready" && data.retryConsent === undefined && state.attempts.length === 2;
  const allowedRetry = state.phase === "review-failed" && state.reason === "not-dispatched" &&
    data.retryConsent === "retry-undispatched-review" && state.attempts.length === 3 && state.attempts[2]?.stage === "review";
  if ((!firstReview && !allowedRetry) ||
      (state.phase !== "review-ready" && state.phase !== "review-failed")) return denied("wrong-stage");

  return propose({ ...commonNext, phase: "review-reserved", genome: state.genome, draft: state.draft });
}

/** Check a reserved phase against fresh host authority before consuming its stage-specific claim. */
export function readReservedDeepStage(raw: unknown, authorization: unknown, now: number) {
  const checked = current(raw, authorization, now);
  if (!checked.ok) return checked;
  const { state, host } = checked;
  const attempt = state.attempts.at(-1);
  if (!attempt || state.phase !== attempt.stage + "-reserved") return denied("wrong-stage");
  return { ok: true as const, state, attempt, authorizationExpiresAt: Date.parse(host.authorizationExpiresAt) };
}

const receiptHead = attempt.extend({ runId: id, scope });
const receipt = z.discriminatedUnion("result", [
  receiptHead.extend({ result: z.literal("failed"), reason: failure }),
  receiptHead.extend({ result: z.literal("analysis-validated"), genome, sourceIds }),
  receiptHead.extend({ result: z.literal("generated"), draft, release: releaseResult }),
  receiptHead.extend({ result: z.literal("advisory-recorded"), draft, advisoryId: id }),
]);

/** Only the trusted worker records receipts after validation, never the model or browser. */
export function reconcileDeepStage(raw: unknown, authorization: unknown, input: unknown, now: number) {
  const checked = current(raw, authorization, now);
  if (!checked.ok) return checked;
  const accepted = receipt.safeParse(input);
  if (!accepted.success) return denied("invalid");
  const { state, host } = checked;
  const result = accepted.data;
  if (result.runId !== state.id || !sameScope(result.scope, state.scope)) return denied("stale");
  const last = state.attempts.at(-1);
  if (!last || last.requestId !== result.requestId || last.stage !== result.stage ||
      state.phase !== result.stage + "-reserved") return denied("wrong-stage");

  if (result.result === "failed") {
    if (state.phase === "review-reserved") {
      return propose({ ...common(state), phase: "review-failed", genome: state.genome,
        draft: state.draft, reason: result.reason });
    }
    return propose({ ...common(state), phase: "blocked", stage: result.stage, reason: result.reason });
  }
  if (state.phase === "analysis-reserved" && result.result === "analysis-validated") {
    // The host must first validate literal evidence against the actual selected
    // account sources. These IDs prove binding, not that any text is true.
    if (!sameIds(state.sourceIds, result.sourceIds) || !sameGenome(result.genome, host.currentGenome)) return denied("invalid-result");
    return state.mode === "pause-for-approval"
      ? propose({ ...common(state), phase: "awaiting-genome-approval", genome: result.genome })
      : propose({ ...common(state), phase: "generation-ready",
        genome: { ...result.genome, decision: "continue-without-approval" } });
  }
  if (state.phase === "generation-reserved" && result.result === "generated") {
    const record = result.release;
    if (!record.ok || record.requestId !== result.requestId || record.generation.mode !== "deep" ||
        record.generation.provider !== state.scope.selection.provider || record.generation.model !== state.scope.selection.model ||
        record.generation.id !== result.draft.generationId || record.kit.id !== result.draft.kitId ||
        record.kit.inputRevision !== state.scope.inputRevision || record.kit.projectId !== state.scope.projectId ||
        record.context.id !== state.genome.contextId || record.context.version !== state.genome.version ||
        record.context.approval !== (state.genome.decision === "approved" ? "approved" : "draft") ||
        record.kit.approval !== "draft" || !sameDraft(result.draft, host.currentDraft)) return denied("invalid-result");
    return propose({ ...common(state), phase: "review-ready", genome: state.genome, draft: result.draft });
  }
  if (state.phase === "review-reserved" && result.result === "advisory-recorded") {
    if (!sameDraft(state.draft, result.draft)) return denied("stale");
    // Advisory receipts can carry only a reference, never replacement copy.
    return propose({ ...common(state), phase: "validation-ready", genome: state.genome, draft: state.draft,
      advisoryId: result.advisoryId });
  }
  return denied("invalid-result");
}

const genomeChange = z.discriminatedUnion("action", [
  z.strictObject({ action: z.literal("edit"), runId: id, from: genome, to: genome }),
  z.strictObject({ action: z.literal("approve"), runId: id, from: genome }),
]);
export function reviewDeepGenome(raw: unknown, authorization: unknown, change: unknown, now: number) {
  const checked = current(raw, authorization, now);
  if (!checked.ok) return checked;
  const command = genomeChange.safeParse(change);
  if (!command.success) return denied("invalid");
  const { state } = checked;
  if (state.phase !== "awaiting-genome-approval" || state.mode !== "pause-for-approval") return denied("wrong-stage");
  const decision = command.data;
  if (decision.runId !== state.id || !sameGenome(decision.from, state.genome)) return denied("stale");
  if (decision.action === "approve") return propose({ ...common(state), phase: "generation-ready",
    genome: { ...state.genome, decision: "approved" } });
  if (decision.to.contextId !== state.genome.contextId || decision.to.evidenceRevision !== state.genome.evidenceRevision ||
      decision.to.version !== state.genome.version + 1) return denied("invalid-result");

  // The host has to commit the edited context and this reference together.
  return propose({ ...common(state), phase: "awaiting-genome-approval", genome: decision.to });
}

const validation = z.strictObject({ runId: id, draft, release: releaseResult });
export function validateDeepDraft(raw: unknown, authorization: unknown, candidate: unknown, now: number) {
  const checked = current(raw, authorization, now);
  if (!checked.ok) return checked;
  const input = validation.safeParse(candidate);
  if (!input.success) return denied("invalid");
  const { state } = checked;
  if (state.phase !== "validation-ready") return denied("wrong-stage");
  if (input.data.runId !== state.id || !sameDraft(state.draft, input.data.draft)) return denied("stale");
  const record = input.data.release;
  if (!record.ok || record.generation.mode !== "deep" || record.generation.provider !== state.scope.selection.provider ||
      record.generation.model !== state.scope.selection.model || record.generation.id !== state.draft.generationId ||
      record.kit.id !== state.draft.kitId || record.kit.projectId !== state.scope.projectId ||
      record.kit.inputRevision !== state.scope.inputRevision || record.kit.approval !== "draft" ||
      record.context.id !== state.genome.contextId || record.context.version !== state.genome.version ||
      record.context.approval !== (state.genome.decision === "approved" ? "approved" : "draft")) return denied("invalid-result");

  const title = record.kit.titles.find(row => row.strategy === record.kit.selectedTitle)?.text;
  if (!title || !assessReleaseReadiness({
    title,
    description: record.kit.descriptionDoc.content.map(row => row.content.map(part => part.text).join("")).join("\n"),
    hashtags: record.kit.hashtags, tags: record.kit.tags,
  }).canApprove) return denied("invalid-result");
  return propose({ ...common(state), phase: "draft-ready", genome: state.genome, draft: state.draft,
    advisoryId: state.advisoryId });
}
