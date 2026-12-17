import { z } from "zod";

import { namedModels } from "@/services/generation/provider-catalog";

const v1 = z.literal(1);
const id = z.uuid();
const utc = z.iso.datetime();
const text = z.string().trim().min(1);
const strings = z.array(text);
const mode = z.enum(["quick", "deep"]);
const strategy = z.enum(["cinematic", "emotional", "curiosity", "discovery", "minimalist"]);
const principal = z.strictObject({ scope: z.enum(["guest", "account"]), id });
const label = text.regex(/^[a-zA-Z0-9_.-]+$/);
const freeModel = namedModels.openrouter.id;
const identity = {
  provider: label,
  model: z.union([text.regex(/^[a-zA-Z0-9_.-]+(?:\/[a-zA-Z0-9_.-]+)*$/), z.literal(freeModel)]),
};
function matchesProvider(value: { provider: string; model: string }) {
  return value.model !== freeModel || value.provider === "openrouter";
}
const selectionIdentity = z.strictObject(identity).refine(matchesProvider);
const usage = z.strictObject({ inputTokens: z.int().nonnegative(), outputTokens: z.int().nonnegative() }).optional();
const latencyMs = z.int().nonnegative().optional();

const input = z.strictObject({
  topic: text,
  type: z.enum(["song", "film", "music-video", "trailer"]).optional(),
  language: text.default("en"),
  brief: text.optional(),
  protectedFacts: strings.optional(),
  credits: strings.optional(),
  links: z.array(z.httpUrl()).optional(),
});

export const releaseRequest = z.strictObject({
  schemaVersion: v1, projectId: id, expectedRevision: id, input,
  mode: mode.default("quick"), selection: selectionIdentity.optional(),
});

// Only the host supplies this state, even for a bounded guest session.
const projectState = z.strictObject({
  id, owner: principal, revision: id, createdAt: utc, updatedAt: utc,
  sourceIds: z.array(id).optional(),
});
export const project = projectState.extend({
  schemaVersion: v1, ...input.shape,
  preferences: z.strictObject({
    theme: z.enum(["system", "dark", "light"]).optional(),
    selection: selectionIdentity.optional(),
  }).optional(),
});
const exchangeState = z.strictObject({
  requestId: id, session: principal, project: projectState,
  contextId: id, contextVersion: z.int().positive(), kitId: id, generationId: id,
});

export const context = z.strictObject({
  id, projectId: id, version: z.int().positive(),
  facts: z.array(z.strictObject({ id, value: text, sourceRef: id }))
    .refine(facts => new Set(facts.map(fact => fact.id)).size === facts.length),
  observations: strings, hypotheses: strings, unknowns: strings, constraints: strings,
  approval: z.enum(["draft", "approved"]),
});

const title = z.strictObject({ strategy, text, rationale: text });
const paragraph = z.strictObject({
  type: z.literal("paragraph"),
  content: z.array(z.strictObject({ type: z.literal("text"), text })).min(1),
});
export const kit = z.strictObject({
  id, projectId: id, contextVersion: z.int().positive(), inputRevision: id,
  // Five distinct values from a five-member enum also guarantee the selection resolves.
  titles: z.array(title).length(5)
    .refine(rows => new Set(rows.map(row => row.strategy)).size === 5)
    .refine(rows => new Set(rows.map(row => row.text.toLowerCase())).size === 5),
  selectedTitle: strategy,
  descriptionDoc: z.strictObject({ type: z.literal("doc"), content: z.array(paragraph).min(1) }),
  hashtags: z.array(text.regex(/^#[^#\s]+$/u)).min(1),
  tags: z.array(text.regex(/^[^#]+$/u)).min(1),
  locks: z.array(z.enum(["titles", "descriptionDoc", "hashtags", "tags"])),
  warnings: strings, approval: z.enum(["draft", "approved"]),
});

// A successful adapter receipt, not the requested model or a mock credit estimate.
export const generation = z.strictObject({
  id, projectId: id, inputRevision: id, mode, ...identity,
  stage: z.literal("validation"), status: z.literal("succeeded"),
  usage, latencyMs,
}).refine(matchesProvider);

// An adapter supplies actual provenance separately from the untrusted model output.
// The output shape mirrors the plain-text probe; it never grants approval or sets IDs.
const adapterResponse = z.strictObject({
  ...identity,
  usage, latencyMs,
  context: context.omit({ id: true, projectId: true, version: true, approval: true }),
  output: z.strictObject({
    ...kit.pick({ titles: true, hashtags: true, tags: true }).shape,
    description: text,
  }),
}).refine(matchesProvider);
const receipt = z.strictObject({ context, kit, generation });
const success = receipt.extend({ schemaVersion: v1, ok: z.literal(true), requestId: id })
  .refine(({ context, kit, generation }) =>
    context.projectId === kit.projectId && kit.projectId === generation.projectId &&
    context.version === kit.contextVersion && kit.inputRevision === generation.inputRevision);
const failure = z.strictObject({
  schemaVersion: v1, ok: z.literal(false), requestId: id,
  code: z.enum(["INVALID_REQUEST", "NOT_FOUND", "STALE_REVISION", "INVALID_RESPONSE", "UNAVAILABLE"]),
  message: text, retryable: z.boolean(),
});
export const releaseResult = z.discriminatedUnion("ok", [success, failure]);
export type ReleaseResult = z.infer<typeof releaseResult>;

type AdapterInput = z.infer<typeof input> &
  Pick<z.infer<typeof releaseRequest>, "projectId" | "mode" | "selection" | "expectedRevision">;

export async function exchangeRelease(
  payload: unknown,
  state: z.input<typeof exchangeState>,
  generate: (input: AdapterInput) => Promise<unknown>,
): Promise<ReleaseResult> {
  const host = exchangeState.safeParse(state);
  const parsed = releaseRequest.safeParse(payload);
  const requestId = host.success ? host.data.requestId : id.safeParse(state?.requestId).data ?? crypto.randomUUID();
  function error(code: z.infer<typeof failure>["code"], message: string, retryable = false) {
    return failure.parse({ schemaVersion: 1, ok: false, code, message, retryable, requestId });
  }

  if (!host.success || !parsed.success) return error("INVALID_REQUEST", "Check your release request.");
  const { project: current, session, contextId, contextVersion, kitId, generationId } = host.data;
  const { projectId, expectedRevision, input, mode, selection } = parsed.data;
  if (current.id !== projectId || current.owner.scope !== session.scope || current.owner.id !== session.id) {
    return error("NOT_FOUND", "Project unavailable.");
  }
  if (expectedRevision !== current.revision) {
    return error("STALE_REVISION", "Reload the project before trying again.");
  }

  let raw: unknown;
  try {
    raw = await generate({ ...input, mode, projectId, expectedRevision, selection });
  } catch {
    return error("UNAVAILABLE", "Generation is temporarily unavailable.", true);
  }
  const result = adapterResponse.safeParse(raw);
  if (!result.success) return error("INVALID_RESPONSE", "Invalid release response.");
  const { output, context: evidence, ...provenance } = result.data;
  // The project ID identifies its supplied topic. Additional references are host-bound.
  const sources = new Set([projectId, ...(current.sourceIds ?? [])]);
  if (evidence.facts.some(fact => !sources.has(fact.sourceRef))) {
    return error("INVALID_RESPONSE", "Unrecognized release source.");
  }
  const { description, ...fields } = output;
  // The v1 wire shape requires nonempty text leaves. Keep intentional empty
  // lines for the existing plain-text readers without adding a new node type.
  const lines: string[] = [];
  let blank = 0;
  for (const value of description.split(/\r\n?|\n/u)) {
    const line = value.trim();
    if (!line) {
      if (lines.length) blank++;
      continue;
    }
    const last = lines.length - 1;
    const previous = lines[last];
    if (blank && previous !== undefined) lines[last] = previous + "\n".repeat(blank + 1) + line;
    else lines.push(line);
    blank = 0;
  }
  const paragraphs = lines.map(line => ({
    type: "paragraph", content: [{ type: "text", text: line }],
  }));
  return success.parse({
    schemaVersion: 1, ok: true, requestId,
    context: { ...evidence, id: contextId, projectId, version: contextVersion, approval: "draft" },
    kit: {
      ...fields, id: kitId, projectId, inputRevision: expectedRevision, contextVersion,
      selectedTitle: "cinematic", locks: [], warnings: [], approval: "draft",
      descriptionDoc: { type: "doc", content: paragraphs },
    },
    generation: {
      ...provenance, id: generationId, projectId, inputRevision: expectedRevision, mode,
      stage: "validation", status: "succeeded",
    },
  });
}
