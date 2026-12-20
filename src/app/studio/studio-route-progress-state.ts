type Progress = { id: number; source: string; phase: "running" | "complete" };

const completionTailMs = 200;
// Next reports the start, not a matching error/end callback. An interrupted
// transition must not leave a permanent indicator on the current page.
const unsettledLimitMs = 15_000;
const listeners = new Set<() => void>();
let latestId = 0;
let progress: Progress | null = null;
let cleanup: ReturnType<typeof setTimeout> | undefined;

function setProgress(next: Progress | null) {
  progress = next;
  for (const listener of listeners) listener();
}

function expire(id: number, delay: number) {
  clearTimeout(cleanup);
  cleanup = setTimeout(() => {
    if (progress?.id === id) setProgress(null);
  }, delay);
}

function inScope(path: string) {
  return path === "/settings" || path === "/profile" || path === "/studio" || path.startsWith("/studio/");
}

export function startStudioRouteProgress(destination: string, type: "push" | "replace" | "traverse") {
  if (type === "traverse") {
    clearTimeout(cleanup);
    if (progress) setProgress(null);
  }
  if (type !== "push") return;
  const current = new URL(window.location.href);
  const next = new URL(destination, current);
  if (current.origin !== next.origin || current.pathname === next.pathname ||
      !inScope(current.pathname) || !inScope(next.pathname)) return;
  const id = ++latestId;
  setProgress({ id, source: current.pathname, phase: "running" });
  expire(id, unsettledLimitMs);
}

export function completeStudioRouteProgress(path: string | null) {
  if (progress?.phase !== "running" || !path || progress.source === path) return;
  const id = progress.id;
  setProgress({ ...progress, phase: "complete" });
  expire(id, completionTailMs);
}

export function subscribeToStudioRouteProgress(listener: () => void) {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}

export function getStudioRouteProgress() { return progress; }
export function getInitialStudioRouteProgress() { return null; }
