import { hindiSample, sampleLanguageInput } from "@/services/generation/sample-language";
import { exchangeRelease, releaseResult, type ReleaseResult } from "@/services/release-contract";

export type QuickProject = Readonly<{
  id: string;
  inputRevision: string;
  topic: string;
  language?: string | undefined;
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
  // Never cut through a vowel mark, conjunct or emoji. With no grapheme
  // segmenter, keep the text for the existing readiness review instead.
  if (typeof Intl.Segmenter !== "function") return singleLine;
  const segments = new Intl.Segmenter(undefined, { granularity: "grapheme" }).segment(singleLine);
  let lead = "";
  for (const { segment } of segments) {
    if (lead.length + segment.length > 63) break;
    lead += segment;
  }
  return lead ? lead.trimEnd() + "…" : singleLine;
}

type FixtureCopy = Pick<QuickKit["kit"], "titles" | "hashtags" | "tags"> & { description: string };

function formatCopy(subject: string, type: QuickProject["type"]): FixtureCopy | undefined {
  if (type === "song") {
    return {
      titles: [
        { strategy: "cinematic", text: subject + " | Press Play", rationale: "Uses a direct invitation to listen without labeling the sound or genre." },
        { strategy: "emotional", text: "Stay With the Sound | " + subject, rationale: "Invites listeners to sit with the track without naming a mood." },
        { strategy: "curiosity", text: "What Do You Hear in " + subject + "?", rationale: "Asks listeners what they notice without describing the music for them." },
        { strategy: "discovery", text: subject + " | Song Release", rationale: "Names the title and release format without assuming a performer or release date." },
        { strategy: "minimalist", text: subject, rationale: "Lets the track name carry the title on its own." },
      ],
      description: "Listen to “" + subject + "”.\nIf a moment in the track sticks with you, tell us where it happens.",
      hashtags: ["#SongRelease", "#Music"],
      tags: ["song release", "listen to the track"],
    };
  }

  if (type === "film") {
    return {
      titles: [
        { strategy: "cinematic", text: subject + " | On Screen", rationale: "Frames the release as a film without hinting at its story." },
        { strategy: "emotional", text: "What Stays With You | " + subject, rationale: "Invites a reaction without claiming how the film will make viewers feel." },
        { strategy: "curiosity", text: "What Will You Notice in " + subject + "?", rationale: "Invites a closer watch without naming a scene or giving away a reveal." },
        { strategy: "discovery", text: subject + " | Film Release", rationale: "Names the title and film format without assuming a genre, cast, or release date." },
        { strategy: "minimalist", text: subject, rationale: "Lets the film title stand without extra framing." },
      ],
      description: "Watch “" + subject + "”.\nShare a scene or detail that stayed with you, without giving away the ending.",
      hashtags: ["#FilmRelease", "#Film"],
      tags: ["film release", "watch the film"],
    };
  }
}

// Explicitly invoked demo adapter. No endpoint, provider key, or network access.
// Templates treat untrusted topic as plain text and never infer credits, dates, links, or named people.
export function runQuickFixture(project: QuickProject, requestId: string = crypto.randomUUID()): Promise<ReleaseResult> {
  const session = { scope: "guest" as const, id: project.guestId ?? project.id };
  const selected = sampleLanguageInput.safeParse(project.language);
  return exchangeRelease(
    {
      schemaVersion: 1, projectId: project.id, expectedRevision: project.inputRevision,
      // An unsupported explicit choice must fail the request, not default to English.
      input: { topic: project.topic, type: project.type, language: selected.success ? selected.data : null },
      mode: "quick",
    },
    {
      requestId, session,
      project: { id: project.id, owner: session, revision: project.inputRevision, createdAt: project.createdAt, updatedAt: project.updatedAt },
      contextId: crypto.randomUUID(), contextVersion: 1, kitId: crypto.randomUUID(), generationId: crypto.randomUUID(),
    },
    async ({ topic, type, language }) => {
      const subject = shortTopic(topic);
      const format = type ? releaseTypes[type] : "Release";
      return {
        ...fixture,
        context: {
          facts: [], observations: [], hypotheses: [], unknowns: ["Credits and release details were not provided."],
          constraints: ["Topic-only example; review titles and add verified details before publishing."],
        },
        output: language === "hi" ? hindiSample(subject, topic, type) : formatCopy(subject, type) ?? {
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
