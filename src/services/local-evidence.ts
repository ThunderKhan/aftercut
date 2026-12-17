import type { ArtworkMetadata } from "@/services/artwork";
import type { GuestProject } from "@/services/guest-project";
import { readPrivateTextEvidence } from "@/services/private-text";
import { releaseContextData } from "@/services/release-context";

export const localEvidenceCapability = "local-evidence-v1" as const;

export type LocalEvidenceScope = Readonly<{
  ownerId: string;
  projectId: string;
  inputRevision: string;
  capability: typeof localEvidenceCapability;
}>;

export function localEvidenceScope(project: GuestProject): LocalEvidenceScope {
  return {
    ownerId: project.owner.id,
    projectId: project.id,
    inputRevision: project.revision,
    capability: localEvidenceCapability,
  };
}

export function localEvidenceScopeKey(scope: LocalEvidenceScope): string {
  return JSON.stringify([scope.ownerId, scope.projectId, scope.inputRevision, scope.capability]);
}

type TextTiming = { cue: number; fromMs: number; toMs: number };
type EvidenceRecord =
  | { id: string; label: string; kind: "supplied"; text: string }
  | { id: string; label: string; kind: "local-text"; text: string; start: number; end: number; assetId: string; timing?: TextTiming }
  | { id: string; label: string; kind: "text-asset"; spanCount: number }
  | { id: string; label: string; kind: "local-palette"; artwork: ArtworkMetadata };

const suppliedLabels: Readonly<Record<string, string>> = {
  brief: "Creative brief",
  genre: "Stated genre",
  mood: "Stated mood or tone",
  audience: "Stated intended audience",
  intent: "Release intent",
  lyrics: "Pasted lyrics",
  script: "Pasted script",
  credit: "Creator-supplied credit",
};

type TextGroup = { assetId: string; label: string; format: "TXT" | "SRT"; spanIds: string[] };
type Inventory = {
  schemaVersion: 1;
  scope: LocalEvidenceScope;
  sources: ReadonlyMap<string, EvidenceRecord>;
  supplied: Array<{ id: string; label: string }>;
  texts: TextGroup[];
  paletteId: string | null;
  unvisitedReferences: ReturnType<typeof releaseContextData>["references"];
  constraints: string[];
  unknowns: string[];
};

export function buildLocalEvidenceInventory(project: GuestProject):
  { ok: true; inventory: Inventory } | { ok: false; code: "source-id-conflict" } {
  const scope = localEvidenceScope(project);
  const sources = new Map<string, EvidenceRecord>();
  const ids = new Set<string>();
  const supplied: Inventory["supplied"] = [];
  const texts: TextGroup[] = [];
  let conflicting = false;
  function mark(id: string) {
    if (ids.has(id)) conflicting = true;
    ids.add(id);
  }
  function add(record: EvidenceRecord) {
    mark(record.id);
    sources.set(record.id, record);
  }
  function suppliedText(id: string, label: string, text: string) {
    add({ kind: "supplied", id, label, text });
    supplied.push({ id, label });
  }

  suppliedText(project.id, "Release topic", project.topic);
  const { evidence, references } = releaseContextData(project.releaseContext);
  for (const row of evidence) {
    const label = suppliedLabels[row.kind];
    if (label) suppliedText(row.id, label, row.value);
  }
  // Unvisited URLs participate in the duplicate-ID check, not in evidence lookup.
  for (const row of references) mark(row.id);

  for (const asset of project.textSources ?? []) {
    const spans = readPrivateTextEvidence(asset);
    add({ kind: "text-asset", id: asset.id, label: asset.name, spanCount: spans.length });
    for (const span of spans) {
      add({
        kind: "local-text", id: span.id, label: asset.name, assetId: asset.id,
        text: span.text, start: span.from, end: span.to,
        ...(span.timing ? { timing: span.timing } : {}),
      });
    }
    texts.push({ assetId: asset.id, label: asset.name, format: asset.kind === "srt" ? "SRT" : "TXT", spanIds: spans.map(({ id }) => id) });
  }

  const artwork = project.artwork;
  if (artwork) add({ kind: "local-palette", id: artwork.id, label: "Measured artwork palette", artwork });
  if (conflicting) return { ok: false, code: "source-id-conflict" };
  return {
    ok: true,
    inventory: {
      schemaVersion: 1,
      scope,
      sources,
      supplied,
      texts,
      paletteId: artwork?.id ?? null,
      unvisitedReferences: references,
      constraints: [...(project.protectedFacts ?? [])],
      unknowns: [
        "Themes and story interpretation were not inferred.",
        ...(evidence.some((row) => row.kind === "mood") ? [] : ["No mood or tone was supplied."]),
        "Audience fit was not inferred or measured.",
        "Artwork subjects and scenes were not identified.",
        "Credits and outside claims were not independently verified.",
      ],
    },
  };
}

export function resolveLocalEvidence(inventory: Inventory, scope: LocalEvidenceScope, id: string):
  { ok: true; record: EvidenceRecord } | { ok: false; code: "scope-mismatch" | "unknown-source" } {
  if (localEvidenceScopeKey(inventory.scope) !== localEvidenceScopeKey(scope)) {
    return { ok: false, code: "scope-mismatch" };
  }
  const record = inventory.sources.get(id);
  return record ? { ok: true, record } : { ok: false, code: "unknown-source" };
}
