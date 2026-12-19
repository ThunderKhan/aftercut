import { startStudioRouteProgress } from "./app/studio/studio-route-progress-state";

// Next invokes this for dispatched navigation, after Link cancellation guards.
// This hook controls local feedback only; no URL or timing leaves this page.
export function onRouterTransitionStart(url: string, navigationType: "push" | "replace" | "traverse") {
  startStudioRouteProgress(url, navigationType);
}
