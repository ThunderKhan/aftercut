import { releaseResult, type ReleaseResult } from "@/services/release-contract";

export type QuickKit = Extract<ReleaseResult, { ok: true }>;

// Read the exact legacy sample format to preserve work already in IndexedDB.
// New drafts never create a sample result.
const fixture = { provider: "aftercut-local", model: "quick-fixture-v1" } as const;

export function readQuickFixture(
  value: unknown,
  project: Readonly<{ id: string; inputRevision: string }>,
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
