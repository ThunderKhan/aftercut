"use client";

import { useState, useSyncExternalStore } from "react";
import { runQuickFixture, type QuickProject } from "@/services/generation/quick";
import {
  createQuickRecovery,
  type RecoveredQuickKit,
  type RecoveryState,
} from "@/services/generation/recovery";

type Save = (result: RecoveredQuickKit) => Promise<"saved" | "stale" | "unavailable">;
type ReadRevision = (projectId: string, guestId: string | undefined) => Promise<string | undefined>;
type Invocation = QuickProject & { save: Save; readRevision: ReadRevision };
const serverIdle: RecoveryState = { phase: "idle" };

export function useLocalQuickRecovery(project: QuickProject, save: Save, readRevision: ReadRevision) {
  // Stable within a mounted editor. The invocation takes its own CAS/read
  // callbacks so later renders cannot retarget an in-flight operation.
  const [recovery] = useState(() => createQuickRecovery<Invocation>({
    async attempt({ project: snapshot, requestId, signal }) {
      signal.throwIfAborted();
      // The ordinary adapter generates only a deterministic, labelled fixture.
      // Its generic v1 INVALID_RESPONSE can also mean bad provenance, so do not
      // treat it as an authorized structural repair.
      const result = await runQuickFixture(snapshot, requestId);
      return { kind: "result", result };
    },
    readCurrentRevision(snapshot) {
      return snapshot.readRevision(snapshot.id, snapshot.guestId);
    },
    commitIfCurrent({ project: snapshot, result }) {
      return snapshot.save(result);
    },
  }));

  const state = useSyncExternalStore(
    recovery.subscribe, () => recovery.getState(project), () => serverIdle,
  );
  const invocation = () => ({ ...project, save, readRevision });
  return {
    state,
    start: () => recovery.start(invocation()),
    retry: () => recovery.retry(invocation()),
    cancel: () => recovery.cancel(project),
  };
}
