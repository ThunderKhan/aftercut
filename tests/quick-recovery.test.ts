import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { createQuickRecovery, type QuickRecoveryAttempt, type RecoveredQuickKit } from "@/services/generation/recovery";
import { releaseResult } from "@/services/release-contract";
import receipt from "./fixtures/release-result.v1.json";

const project = { id: receipt.kit.projectId, inputRevision: receipt.kit.inputRevision, topic: "Fictional clockmaker" };
const revised = receipt.kit.id;
const canary = "private-recovery-fixture-not-for-display";

function success(requestId: string): QuickRecoveryAttempt {
  return { kind: "result", result: releaseResult.parse({ ...structuredClone(receipt), requestId }) };
}

function deferred<T>() {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>(done => { resolve = done; });
  return { promise, resolve };
}

type AdapterInput = { project: typeof project; phase: "generate" | "repair"; requestId: string; signal: AbortSignal };

type AttemptFn = (input: AdapterInput) => Promise<QuickRecoveryAttempt>;

function harness(adapter: AttemptFn = async ({ requestId }) => success(requestId)) {
  const attempt = vi.fn<AttemptFn>(adapter);
  let current: string | undefined = project.inputRevision;
  let saved = "previous valid release";
  const commit = vi.fn(async ({ project: snapshot, result }: { project: typeof project; result: RecoveredQuickKit }) => {
    if (snapshot.inputRevision !== current) return "stale" as const;
    saved = result.kit.titles[0]!.text;
    return "saved" as const;
  });
  const read = vi.fn(() => current);
  const recovery = createQuickRecovery<typeof project>({ attempt, readCurrentRevision: read, commitIfCurrent: commit });
  const phases: string[] = [];
  recovery.subscribe(() => phases.push(recovery.getState(project).phase));
  return { recovery, attempt, read, commit, phases, saved: () => saved, revise: (next = revised) => { current = next; } };
}

const noNetwork = vi.fn(() => { throw Error("offline recovery contract must never open the network"); });

beforeEach(() => { noNetwork.mockClear(); vi.stubGlobal("fetch", noNetwork); });
afterEach(() => {
  expect(noNetwork).not.toHaveBeenCalled();
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

describe("local Quick recovery, synthetic receipts only", () => {
  it("coalesces duplicate starts, pins the input, and replays without writing twice", async () => {
    const h = harness();
    const opened = { ...project };
    const first = h.recovery.start(opened);
    expect(h.recovery.start(project)).toBe(first);
    opened.topic = "An edit before the adapter resolves";
    const result = await first;
    expect(result.phase).toBe("succeeded");
    expect(h.attempt).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({
      project, phase: "generate", requestId: result.requestId,
    }));
    expect(Object.isFrozen(h.attempt.mock.calls[0]![0].project)).toBe(true);
    expect(await h.recovery.start(project)).toEqual(result);
    expect(h.commit).toHaveBeenCalledTimes(1);
    expect(h.phases).toEqual(["generating", "persisting", "succeeded"]);
    h.revise();
    expect(await h.recovery.start(project)).toMatchObject({
      requestId: result.requestId, phase: "failed", error: { code: "STALE_REVISION", retryable: false },
    });
    expect(h.attempt).toHaveBeenCalledTimes(1);
  });

  it("repairs only one explicit structural failure, on the same request ID", async () => {
    const a = vi.fn<(arg: AdapterInput) => Promise<QuickRecoveryAttempt>>()
      .mockResolvedValueOnce({ kind: "invalid-structure" })
      .mockImplementationOnce(async ({ requestId }) => success(requestId));
    const h = harness(a);
    const result = await h.recovery.start(project);
    expect(result.phase).toBe("succeeded");
    expect(a.mock.calls.map(([call]) => [call.phase, call.requestId])).toEqual([
      ["generate", result.requestId], ["repair", result.requestId],
    ]);
    expect(h.phases).toEqual(["generating", "repairing", "persisting", "succeeded"]);
    expect(h.commit).toHaveBeenCalledTimes(1);
  });

  it("never persists or retries a second invalid structure", async () => {
    const h = harness(vi.fn(async () => ({ kind: "invalid-structure" } as const)));
    const result = await h.recovery.start(project);
    expect(result).toMatchObject({ phase: "failed", error: { code: "INVALID_RESPONSE", retryable: false } });
    expect(await h.recovery.retry(project)).toEqual(result);
    expect(h.attempt).toHaveBeenCalledTimes(2);
    expect(h.commit).not.toHaveBeenCalled();
    expect(h.saved()).toBe("previous valid release");
  });

  it("only retries a confirmed no-dispatch outage by an explicit, coalesced request", async () => {
    const dispatch = vi.fn();
    const a = vi.fn<(arg: AdapterInput) => Promise<QuickRecoveryAttempt>>()
      .mockResolvedValueOnce({ kind: "not-dispatched", code: "RATE_LIMIT" })
      .mockImplementationOnce(async ({ requestId }) => { dispatch(); return success(requestId); });
    const h = harness(a);
    const first = await h.recovery.start(project);
    expect(first).toMatchObject({ phase: "failed", error: { code: "RATE_LIMIT", retryable: true } });
    expect(await h.recovery.start(project)).toEqual(first);
    expect(dispatch).not.toHaveBeenCalled();
    const second = h.recovery.retry(project);
    expect(h.recovery.retry(project)).toBe(second);
    const final = await second;
    expect(final).toMatchObject({ phase: "succeeded", requestId: first.requestId });
    expect(await h.recovery.retry(project)).toEqual(final);
    expect(h.phases).toEqual(["generating", "failed", "retrying", "persisting", "succeeded"]);
    expect(dispatch).toHaveBeenCalledTimes(1);
    expect(h.commit).toHaveBeenCalledTimes(1);
  });

  it("does not retry a repeated pre-dispatch failure or a repair interruption", async () => {
    const blocked = { kind: "not-dispatched", code: "UNAVAILABLE" } as const;
    const h = harness(vi.fn(async () => blocked));
    const first = await h.recovery.start(project);
    expect(first).toMatchObject({ error: { retryable: true } });
    const final = await h.recovery.retry(project);
    expect(final).toMatchObject({ requestId: first.requestId, error: { retryable: false } });
    expect(await h.recovery.retry(project)).toEqual(final);
    expect(h.attempt).toHaveBeenCalledTimes(2);
    const a = vi.fn<(arg: AdapterInput) => Promise<QuickRecoveryAttempt>>()
      .mockResolvedValueOnce({ kind: "invalid-structure" }).mockResolvedValueOnce(blocked);
    const repairing = harness(a);
    const stopped = await repairing.recovery.start(project);
    expect(stopped).toMatchObject({ phase: "failed", error: { code: "UNAVAILABLE", retryable: false } });
    expect(await repairing.recovery.retry(project)).toEqual(stopped);
    expect(a).toHaveBeenCalledTimes(2);
    expect(repairing.commit).not.toHaveBeenCalled();
  });

  it("passes no upstream error text to the UI and treats a wrong receipt as terminal", async () => {
    const h = harness(vi.fn(async ({ requestId }) => ({
      kind: "result", result: {
        schemaVersion: 1, ok: false, requestId, code: "UNAVAILABLE", message: canary, retryable: true,
      },
    } as const)));
    const first = await h.recovery.start(project);
    expect(first).toMatchObject({ phase: "failed", error: { code: "UNAVAILABLE", retryable: false } });
    expect(JSON.stringify(first)).not.toContain(canary);
    expect(await h.recovery.retry(project)).toEqual(first);
    expect(h.attempt).toHaveBeenCalledTimes(1);
    const mismatched = harness(vi.fn(async () => success(receipt.requestId)));
    expect(await mismatched.recovery.start(project)).toMatchObject({ error: { code: "INVALID_RESPONSE", retryable: false } });
    expect(mismatched.commit).not.toHaveBeenCalled();
  });

  it("rejects stale input before dispatch and at the atomic write after latency", async () => {
    const alreadyStale = harness();
    alreadyStale.revise();
    expect(await alreadyStale.recovery.start(project)).toMatchObject({ error: { code: "STALE_REVISION" } });
    expect(alreadyStale.attempt).not.toHaveBeenCalled();

    const entered = deferred<string>();
    const late = deferred<QuickRecoveryAttempt>();
    const h = harness(vi.fn(async ({ requestId }) => { entered.resolve(requestId); return late.promise; }));
    const run = h.recovery.start(project);
    const id = await entered.promise;
    h.revise();
    late.resolve(success(id));
    expect(await run).toMatchObject({ phase: "failed", error: { code: "STALE_REVISION", retryable: false } });
    expect(h.commit).toHaveBeenCalledTimes(1);
    expect(h.saved()).toBe("previous valid release");
  });

  it.each(["cancel", "timeout"] as const)("never persists a late receipt after %s", async (reason) => {
    vi.useFakeTimers();
    const entered = deferred<string>();
    const late = deferred<QuickRecoveryAttempt>();
    const h = harness(vi.fn(async ({ requestId }) => { entered.resolve(requestId); return late.promise; }));
    const run = h.recovery.start(project);
    const id = await entered.promise;
    if (reason === "cancel") expect(h.recovery.cancel(project)).toBe(true);
    else await vi.advanceTimersByTimeAsync(15_000);
    const result = await run;
    expect(result).toMatchObject({
      phase: "failed", requestId: id, error: { code: reason === "cancel" ? "CANCELLED" : "TIMEOUT", retryable: false },
    });
    late.resolve(success(id));
    await Promise.resolve();
    expect(await h.recovery.retry(project)).toEqual(result);
    expect(h.attempt).toHaveBeenCalledTimes(1);
    expect(h.commit).not.toHaveBeenCalled();
    expect(h.saved()).toBe("previous valid release");
  });

  it("reports a failing atomic write accurately and does not pretend to cancel it", async () => {
    const started = deferred<void>();
    const saved = deferred<"saved">();
    const h = harness();
    h.commit.mockImplementationOnce(async () => { started.resolve(); return saved.promise; });
    const run = h.recovery.start(project);
    await started.promise;
    expect(h.recovery.getState(project).phase).toBe("persisting");
    expect(h.recovery.cancel(project)).toBe(false);
    saved.resolve("saved");
    expect(await run).toMatchObject({ phase: "succeeded" });
    const failed = harness();
    failed.commit.mockRejectedValueOnce(Error(canary));
    const result = await failed.recovery.start(project);
    expect(result).toMatchObject({ phase: "failed", error: { code: "SAVE_FAILED", retryable: false } });
    expect(JSON.stringify(result)).not.toContain(canary);
    expect(failed.saved()).toBe("previous valid release");
  });
});
