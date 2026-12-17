import { releaseResult, type ReleaseResult } from "@/services/release-contract";

export type RecoveredQuickKit = Extract<ReleaseResult, { ok: true }>;
type ContractFailure = Extract<ReleaseResult, { ok: false }>;
type ProjectRevision = Readonly<{ id: string; inputRevision: string }>;
type SafeTransient = "UNAVAILABLE" | "RATE_LIMIT";
export type QuickRecoveryAttempt =
  | { kind: "result"; result: ReleaseResult }
  | { kind: "invalid-structure" }
  // Only an adapter that knows nothing was sent may return this variant.
  | { kind: "not-dispatched"; code: SafeTransient };

const errorText = {
  INVALID_REQUEST: "Check the release request before trying again.",
  NOT_FOUND: "This draft is no longer available.",
  STALE_REVISION: "The draft changed. Reopen it before generating again.",
  INVALID_RESPONSE: "The generation response was invalid. Your draft is unchanged.",
  UNAVAILABLE: "Generation is temporarily unavailable. Your draft is unchanged.",
  RATE_LIMIT: "The generation limit was reached. Your draft is unchanged.",
  TIMEOUT: "Generation timed out. Your draft is unchanged.",
  CANCELLED: "Generation was cancelled. Your draft is unchanged.",
  SAVE_FAILED: "The generated kit could not be saved safely.",
  NO_OPERATION: "There is no generation attempt to retry.",
  CAPACITY: "This local session has reached its generation limit.",
} as const satisfies Record<ContractFailure["code"] | SafeTransient | "TIMEOUT" | "CANCELLED" | "SAVE_FAILED" | "NO_OPERATION" | "CAPACITY", string>;

type ErrorCode = keyof typeof errorText;
export type RecoveryPhase = "generating" | "repairing" | "retrying" | "persisting";
type RunIdentity = { requestId: string; inputRevision: string };
type PendingRecovery = RunIdentity & { phase: RecoveryPhase };
type FailedRecovery = RunIdentity & { phase: "failed"; error: { code: ErrorCode; message: string; retryable: boolean } };
type AcceptedRecovery = RunIdentity & { phase: "succeeded"; result: RecoveredQuickKit };
export type SettledRecovery = AcceptedRecovery | FailedRecovery;
export type RecoveryState = { phase: "idle" } | PendingRecovery | SettledRecovery;

type RecoveryDependencies<Project extends ProjectRevision> = {
  attempt(input: {
    project: Project;
    phase: "generate" | "repair";
    requestId: string;
    signal: AbortSignal;
  }): Promise<QuickRecoveryAttempt>;
  readCurrentRevision(project: Project): string | undefined | Promise<string | undefined>;
  // Must check the revision and write in ONE transaction. Do not preflight then write.
  commitIfCurrent(input: { project: Project; result: RecoveredQuickKit }): Promise<"saved" | "stale" | "unavailable">;
};

type Slot = {
  identity: RunIdentity;
  state: PendingRecovery | SettledRecovery;
  pending: Promise<SettledRecovery> | undefined;
  controller: AbortController | undefined;
  retried: boolean;
};

const IDLE = { phase: "idle" } as const;
const DEADLINE_MS = 15_000;
const MAX_OPERATIONS = 64;

function failure(identity: RunIdentity, code: ErrorCode, retryable = false): FailedRecovery {
  return { ...identity, phase: "failed", error: { code, message: errorText[code], retryable } };
}

function throughSignal<T>(signal: AbortSignal, task: () => T | Promise<T>): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const abort = () => reject(signal.reason);
    if (signal.aborted) return abort();
    signal.addEventListener("abort", abort, { once: true });
    // Ignore late results even when an injected adapter does not honor cancel.
    Promise.resolve().then(() => {
      signal.throwIfAborted();
      return task();
    }).then(
      (value) => { signal.removeEventListener("abort", abort); resolve(value); },
      (error: unknown) => { signal.removeEventListener("abort", abort); reject(error); },
    );
  });
}

// Create once per local editor session, not per click. This is deliberately
// in-memory: it must not provide production or cross-tab billing idempotency.
export function createQuickRecovery<Project extends ProjectRevision>(deps: RecoveryDependencies<Project>) {
  const operations = new Map<string, Slot>();
  const listeners = new Set<() => void>();
  const keyOf = (project: ProjectRevision) => JSON.stringify([project.id, project.inputRevision]);
  const identityFor = (project: ProjectRevision): RunIdentity => ({
    requestId: crypto.randomUUID(), inputRevision: project.inputRevision,
  });

  function publish(slot: Slot, state: PendingRecovery | SettledRecovery) {
    slot.state = state;
    for (const listen of listeners) {
      // A UI subscriber is an observer, not a participant in generation.
      try { listen(); } catch { /* Ignore observer failures. */ }
    }
  }

  async function checkRevision(project: Project): Promise<ErrorCode | undefined> {
    const current = await deps.readCurrentRevision(project);
    return current === undefined ? "NOT_FOUND" : current === project.inputRevision ? undefined : "STALE_REVISION";
  }

  async function replay(slot: Slot, project: Project): Promise<SettledRecovery> {
    const state = slot.state;
    if (state.phase === "failed") return state;
    if (state.phase !== "succeeded") return failure(slot.identity, "UNAVAILABLE");
    try {
      const error = await checkRevision(project);
      return error ? failure(slot.identity, error) : state;
    } catch {
      return failure(slot.identity, "UNAVAILABLE");
    }
  }

  function launch(slot: Slot, project: Project, retrying: boolean): Promise<SettledRecovery> {
    // The editor supplies just scalar project input at this boundary. Pin the
    // snapshot so rerenders and edits cannot retarget an in-flight request.
    const snapshot = Object.freeze({ ...project });
    const controller = new AbortController();
    const { signal } = controller;
    const { identity } = slot;
    slot.controller = controller;
    const timeout = setTimeout(() => controller.abort("TIMEOUT"), DEADLINE_MS);

    async function run(): Promise<SettledRecovery> {
      let phase: "generate" | "repair" = "generate";
      try {
        for (;;) {
          let error: ErrorCode | undefined;
          try {
            error = await throughSignal(signal, () => checkRevision(snapshot));
          } catch {
            signal.throwIfAborted();
            // A failed revision read has definitively not reached the adapter.
            return failure(identity, "UNAVAILABLE", phase === "generate" && !slot.retried);
          }
          if (error) return failure(identity, error);
          const receipt = await throughSignal(signal, () => deps.attempt({
            project: snapshot, phase, requestId: identity.requestId, signal,
          }));
          if (receipt.kind === "not-dispatched") {
            if (receipt.code !== "UNAVAILABLE" && receipt.code !== "RATE_LIMIT") {
              return failure(identity, "INVALID_RESPONSE");
            }
            // A failed repair must not replay the initial generation.
            return failure(identity, receipt.code, phase === "generate" && !slot.retried);
          }
          if (receipt.kind === "invalid-structure") {
            if (phase === "repair") return failure(identity, "INVALID_RESPONSE");
            phase = "repair";
            publish(slot, { ...identity, phase: "repairing" });
            continue;
          }
          const parsed = releaseResult.safeParse(receipt.result);
          if (!parsed.success || parsed.data.requestId !== identity.requestId) {
            return failure(identity, "INVALID_RESPONSE");
          }
          if (!parsed.data.ok) return failure(identity, parsed.data.code);
          const result = parsed.data;
          if (result.kit.inputRevision !== snapshot.inputRevision || result.kit.projectId !== snapshot.id ||
              result.generation.mode !== "quick" || result.kit.approval !== "draft" || result.context.approval !== "draft") {
            return failure(identity, "INVALID_RESPONSE");
          }
          signal.throwIfAborted();
          // Cancellation/deadlines govern inference only. Once this transaction
          // begins its result must be reported; it cannot be called cancelled.
          clearTimeout(timeout);
          publish(slot, { ...identity, phase: "persisting" });
          try {
            const saved = await deps.commitIfCurrent({
              project: snapshot, result,
            });
            return saved === "saved"
              ? { ...identity, phase: "succeeded", result }
              : failure(identity, saved === "stale" ? "STALE_REVISION" : "SAVE_FAILED");
          } catch {
            return failure(identity, "SAVE_FAILED");
          }
        }
      } catch {
        return failure(identity, signal.aborted
          ? signal.reason === "TIMEOUT" ? "TIMEOUT" : "CANCELLED"
          : "UNAVAILABLE");
      } finally {
        clearTimeout(timeout);
      }
    }

    const pending = Promise.resolve().then(run).then((settled) => {
      slot.pending = undefined;
      slot.controller = undefined;
      publish(slot, settled);
      return settled;
    });
    slot.pending = pending;
    publish(slot, { ...identity, phase: retrying ? "retrying" : "generating" });
    return pending;
  }

  return {
    getState(project: ProjectRevision): RecoveryState {
      return operations.get(keyOf(project))?.state ?? IDLE;
    },

    subscribe(listener: () => void) {
      listeners.add(listener);
      return () => { listeners.delete(listener); };
    },

    start(project: Project): Promise<SettledRecovery> {
      const key = keyOf(project);
      const existing = operations.get(key);
      if (existing) return existing.pending ?? replay(existing, project);
      const identity = identityFor(project);
      // Never evict ids to allow another attempt for the same revision.
      if (operations.size >= MAX_OPERATIONS) return Promise.resolve(failure(identity, "CAPACITY"));
      const slot: Slot = {
        identity, state: { ...identity, phase: "generating" },
        pending: undefined, controller: undefined, retried: false,
      };
      operations.set(key, slot);
      return launch(slot, project, false);
    },

    retry(project: Project): Promise<SettledRecovery> {
      const slot = operations.get(keyOf(project));
      if (!slot) return Promise.resolve(failure(identityFor(project), "NO_OPERATION"));
      if (slot.pending) return slot.pending;
      if (slot.state.phase !== "failed" || !slot.state.error.retryable || slot.retried) {
        return replay(slot, project);
      }
      slot.retried = true;
      return launch(slot, project, true);
    },

    cancel(project: ProjectRevision): boolean {
      const slot = operations.get(keyOf(project));
      if (!slot?.controller || slot.controller.signal.aborted || slot.state.phase === "persisting") return false;
      slot.controller.abort("CANCELLED");
      return true;
    },
  };
}
