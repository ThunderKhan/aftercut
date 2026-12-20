"use client";

import { usePathname } from "next/navigation";
import { useLayoutEffect, useSyncExternalStore } from "react";
import {
  completeStudioRouteProgress, getInitialStudioRouteProgress, getStudioRouteProgress, subscribeToStudioRouteProgress,
} from "./studio-route-progress-state";
import styles from "./studio-progress-link.module.css";

export function StudioRouteProgress() {
  const pathname = usePathname();
  const progress = useSyncExternalStore(subscribeToStudioRouteProgress, getStudioRouteProgress, getInitialStudioRouteProgress);
  useLayoutEffect(() => { completeStudioRouteProgress(pathname); }, [pathname]);
  return progress && <div className={styles.progress} data-studio-route-progress={progress.phase} aria-hidden="true" />;
}
