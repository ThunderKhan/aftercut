import { z } from "zod";

import { assessEditorialReadiness, editorialDraft, type EditorialDraft } from "@/services/editorial-kit";
import { kit, project } from "@/services/release-contract";

// Local AC-024 boundary, not a transport or a generator. The caller supplies a
// freshly owned editor snapshot, never an owner or lock list from model output.
const section = kit.shape.locks.element;
export type ReleaseSection = z.infer<typeof section>;
type Section = ReleaseSection;

export const releaseSectionLabels: Record<ReleaseSection, string> = {
  titles: "Titles", descriptionDoc: "Description", hashtags: "Hashtags", tags: "YouTube tags",
};
const snapshot = z.strictObject({
  session: project.shape.owner,
  project: project.pick({ id: true, owner: true, revision: true }),
  kit: kit.pick({ id: true, projectId: true, contextVersion: true, inputRevision: true, locks: true }),
  draft: editorialDraft,
}).refine(({ session, project, kit }) =>
  session.scope === project.owner.scope && session.id === project.owner.id &&
  kit.projectId === project.id && kit.inputRevision === project.revision &&
  new Set(kit.locks).size === kit.locks.length);
type Snapshot = z.infer<typeof snapshot>;
const intent = z.strictObject({ section, expectedRevision: z.uuid() });
const lockChange = intent.extend({ locked: z.boolean() });
const request = intent.extend({ requestId: z.uuid() });
const response = z.strictObject({ requestId: z.uuid(), section, value: z.string() });

function sameEdition(before: Snapshot, now: Snapshot): boolean {
  return before.session.scope === now.session.scope && before.session.id === now.session.id &&
    before.project.id === now.project.id && before.project.revision === now.project.revision &&
    before.kit.id === now.kit.id && before.kit.contextVersion === now.kit.contextVersion &&
    before.kit.locks.length === now.kit.locks.length &&
    before.kit.locks.every(lock => now.kit.locks.includes(lock)) &&
    before.draft.revision === now.draft.revision && before.draft.approvedRevision === now.draft.approvedRevision &&
    before.draft.selectedTitle === now.draft.selectedTitle &&
    before.draft.description === now.draft.description && before.draft.tags === now.draft.tags &&
    before.draft.hashtags === now.draft.hashtags && editorialDraft.shape.selectedTitle.options.every(
      name => before.draft.titles[name] === now.draft.titles[name],
    );
}

// Both lock edits and replacements rotate the same editorial revision. Even a
// lock followed by an unlock must invalidate a previously planned replacement.
// A proposal is not a write: the owner must atomically compare the pinned scope
// and expected revision and save both draft and locks, or discard the proposal.
function propose(now: Snapshot, nextRevision: string, draft: EditorialDraft, locks: Section[]) {
  if (nextRevision === now.draft.revision || nextRevision === now.kit.id || nextRevision === now.project.revision) {
    return { status: "invalid" } as const;
  }
  const next = editorialDraft.safeParse({ ...draft, revision: nextRevision, approvedRevision: null });
  if (!next.success) return { status: "invalid" } as const;
  return {
    status: "proposed", expectedRevision: now.draft.revision, draft: next.data, locks,
  } as const;
}

export function changeSectionLock(state: unknown, command: unknown, nextRevision: string) {
  const current = snapshot.safeParse(state);
  const parsed = lockChange.safeParse(command);
  if (!current.success || !parsed.success) return { status: "invalid" } as const;
  const now = current.data;
  const { section, locked, expectedRevision } = parsed.data;
  if (now.draft.revision !== expectedRevision) return { status: "stale" } as const;
  const locks = new Set(now.kit.locks);
  if (locks.has(section) === locked) return { status: "unchanged" } as const;
  if (locked) locks.add(section);
  else locks.delete(section);
  return propose(now, nextRevision, now.draft, [...locks]);
}

// Compare the editor's public representation, not incidental CRLF or spacing.
// Tags use one item per line, unlike whitespace-separated hashtags.
function comparable(draft: EditorialDraft, target: Section): string {
  switch (target) {
    case "titles": return draft.titles[draft.selectedTitle].trim();
    case "descriptionDoc": return draft.description.replace(/\r\n?/gu, "\n").trim();
    case "hashtags": return draft.hashtags.trim().split(/\s+/u).join(" ");
    case "tags": return draft.tags.split(/\r\n?|\n/u).map(tag => tag.trim()).filter(Boolean).join("\n");
  }
}

// Only the selected title may change. The titles lock protects all strategies.
function replace(draft: EditorialDraft, target: Section, value: string): EditorialDraft {
  switch (target) {
    case "titles": return { ...draft, titles: { ...draft.titles, [draft.selectedTitle]: value } };
    case "descriptionDoc": return { ...draft, description: value };
    case "hashtags": return { ...draft, hashtags: value };
    case "tags": return { ...draft, tags: value };
  }
}

export function planSectionReplacement(state: unknown, command: unknown) {
  const original = snapshot.safeParse(state);
  const parsed = request.safeParse(command);
  if (!original.success || !parsed.success) return { status: "invalid" } as const;
  const before = original.data;
  const { section: target, expectedRevision, requestId } = parsed.data;
  if (before.draft.revision !== expectedRevision) return { status: "stale" } as const;
  if (before.kit.locks.includes(target)) return { status: "locked" } as const;

  return {
    status: "ready", section: target, requestId,
    reconcile(freshState: unknown, candidate: unknown, nextRevision: string) {
      const fresh = snapshot.safeParse(freshState);
      if (!fresh.success || !sameEdition(before, fresh.data)) return { status: "stale" } as const;
      const now = fresh.data;
      const answer = response.safeParse(candidate);
      if (!answer.success || answer.data.requestId !== requestId || answer.data.section !== target) {
        return { status: "invalid" } as const;
      }
      const next = propose(now, nextRevision, replace(now.draft, target, answer.data.value), now.kit.locks);
      if (next.status !== "proposed") return next;
      const value = comparable(next.draft, target);
      if (value === comparable(now.draft, target)) return { status: "unchanged" } as const;
      if (!value) return { status: "invalid" } as const;
      if (target === "titles" && Object.entries(now.draft.titles).some(([strategy, title]) =>
        strategy !== now.draft.selectedTitle && title.trim().toLowerCase() === value.toLowerCase())) {
        return { status: "invalid" } as const;
      }
      const field = target === "titles" ? "title" : target === "descriptionDoc" ? "description" : target;
      if (assessEditorialReadiness(next.draft).findings.some(item =>
        item.field === field && item.severity === "blocking")) return { status: "invalid" } as const;
      return next;
    },
  } as const;
}
