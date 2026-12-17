import { exchangeRelease, releaseResult, type ReleaseResult } from "@/services/release-contract";

export type QuickProject = Readonly<{
  id: string;
  inputRevision: string;
  topic: string;
  type?: "song" | "film" | "music-video" | "trailer" | undefined;
  createdAt: string;
  updatedAt: string;
  guestId?: string | undefined;
}>;

export type QuickKit = Extract<ReleaseResult, { ok: true }>;
export type QuickSave = "saved" | "stale" | "unavailable";

const fixture = { provider: "aftercut-local", model: "quick-fixture-v1" } as const;

export function readQuickFixture(
  value: unknown,
  project: Pick<QuickProject, "id" | "inputRevision">,
): QuickKit | null {
  const parsed = releaseResult.safeParse(value);
  if (!parsed.success || !parsed.data.ok) return null;
  const result = parsed.data;
  return result.kit.projectId === project.id &&
    result.kit.inputRevision === project.inputRevision &&
    result.generation.mode === "quick" &&
    result.generation.provider === fixture.provider &&
    result.generation.model === fixture.model ? result : null;
}

const releaseTypes = {
  song: "Song",
  film: "Film",
  "music-video": "Music Video",
  trailer: "Trailer",
} satisfies Record<NonNullable<QuickProject["type"]>, string>;

function shortTopic(topic: string): string {
  const singleLine = topic.replace(/\s+/gu, " ").trim();
  if (singleLine.length <= 64) return singleLine;
  // Keep code points intact while reserving space for platform title suffixes.
  let lead = "";
  for (const point of singleLine) {
    if (lead.length + point.length > 63) break;
    lead += point;
  }
  return lead.trimEnd() + "…";
}

// Explicitly invoked demo adapter. No endpoint, provider key, or network access.
// Templates treat untrusted topic as plain text and never infer credits, dates, links, or named people.
export function runQuickFixture(project: QuickProject, requestId: string = crypto.randomUUID()): Promise<ReleaseResult> {
  const session = { scope: "guest" as const, id: project.guestId ?? project.id };
  return exchangeRelease(
    {
      schemaVersion: 1, projectId: project.id, expectedRevision: project.inputRevision,
      input: { topic: project.topic, type: project.type }, mode: "quick",
    },
    {
      requestId, session,
      project: { id: project.id, owner: session, revision: project.inputRevision, createdAt: project.createdAt, updatedAt: project.updatedAt },
      contextId: crypto.randomUUID(), contextVersion: 1, kitId: crypto.randomUUID(), generationId: crypto.randomUUID(),
    },
    async ({ topic, type }) => {
      const subject = shortTopic(topic);
      const format = type ? releaseTypes[type] : "Release";
      return {
        ...fixture,
        context: {
          facts: [], observations: [], hypotheses: [], unknowns: ["Credits and release details were not provided."],
          constraints: ["Topic-only example; review titles and add verified details before publishing."],
        },
        output: {
          titles: [
            { strategy: "cinematic", text: subject + " | A First Look", rationale: "Frames the topic as a first look without giving the story away." },
            { strategy: "emotional", text: "Take a Moment With " + subject, rationale: "Makes space for a personal response without deciding what the viewer should feel." },
            { strategy: "curiosity", text: "What Draws You Into " + subject + "?", rationale: "Invites a question without inventing a plot twist." },
            { strategy: "discovery", text: subject + " | " + format + " Preview", rationale: "Pairs the topic with its format so a viewer can tell what to expect." },
            { strategy: "minimalist", text: subject, rationale: "Lets the topic stand without extra framing." },
          ],
          description: "A first look at “" + subject + "”.\nWhat stays with you?",
          hashtags: ["#" + format.replace(/\s+/gu, "") + "Preview", "#NewRelease"],
          tags: [format.toLowerCase() + " preview", "release preview"],
        },
      };
    },
  );
}
