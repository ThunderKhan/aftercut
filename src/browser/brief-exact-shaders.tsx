"use client";

import dynamic from "next/dynamic";
import { useEffect, useRef, useSyncExternalStore } from "react";
import { useStudioScheme } from "./studio-appearance";
import { useStudioBackdropPaused } from "./studio-backdrop-motion";
import grid from "./brief-grid.module.css";
import composer from "./guest-project-create.module.css";

const PewterObsidianGrid = dynamic(() => import("./vendor/pewter-obsidian-grid"), { ssr: false });
const AiGlowBorder = dynamic(() => import("./vendor/honest-ai-glow-border"), { ssr: false });
const edgePalette = {
  light: ["#a33300", "#ec4e02"],
  dark: ["#ec4e02", "#ffac78"],
};
const pewterPalette = {
  color1: "#0e0e0f",
  color2: "#322f2f",
  color3: "#78635a",
  color4: "#dbd9d3",
  color5: "#faf5f0",
};
const motion = "(prefers-reduced-motion: reduce), (pointer: coarse)";
const forced = "(forced-colors: active)";
const server = () => false;
const getMotion = () => window.matchMedia(motion).matches;
const getForced = () => window.matchMedia(forced).matches;
function subscribe(query: string, notify: () => void) {
  const media = window.matchMedia(query);
  media.addEventListener("change", notify);
  return () => media.removeEventListener("change", notify);
}
const watchMotion = (notify: () => void) => subscribe(motion, notify);
const watchForced = (notify: () => void) => subscribe(forced, notify);

export function BriefExactBackdrop({ intensity, pending = false }: { intensity: "idle" | "writing" | "work"; pending?: boolean }) {
  const devicePaused = useSyncExternalStore(watchMotion, getMotion, server);
  const userPaused = useStudioBackdropPaused();
  // Keep the Brief moving while writing; pause during generation or later steps.
  const paused = devicePaused || userPaused || pending || intensity === "work";
  const forcedColors = useSyncExternalStore(watchForced, getForced, server);

  return (
    <div className={grid.grid} data-studio-brief-grid="" data-intensity={intensity} aria-hidden="true">
      {!forcedColors && <div className={grid.pewter} data-studio-exact-pewter={paused ? "still" : "play"}>
        <PewterObsidianGrid {...pewterPalette} paused={paused} />
      </div>}
      <div className={grid.marks} data-studio-grid-marks="" />
    </div>
  );
}

export function BriefExactOutline({ focus, pending, onFocusEnd }: {
  focus: boolean;
  pending: boolean;
  onFocusEnd: (focus: false) => void;
}) {
  const forcedColors = useSyncExternalStore(watchForced, getForced, server);
  const scheme = useStudioScheme();
  const perimeter = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const surface = perimeter.current;
    if (!focus || forcedColors || !surface) return;
    let timer: number | undefined;
    const start = () => {
      if (!surface.querySelector('[data-shader-ready="true"]') || timer !== undefined) return;
      observer.disconnect();
      timer = window.setTimeout(() => onFocusEnd(false), 2600);
    };
    const observer = new MutationObserver(start);
    observer.observe(surface, { attributes: true, attributeFilter: ["data-shader-ready"], childList: true, subtree: true });
    start();
    return () => {
      observer.disconnect();
      window.clearTimeout(timer);
    };
  }, [focus, forcedColors, onFocusEnd]);

  if (forcedColors) return null;
  const phase = pending ? "pending" : focus ? "focus" : "idle";

  return (
    <div className={composer.exactPerimeterClip} data-glow-phase={phase} ref={perimeter} aria-hidden="true">
      <span className={composer.exactPerimeterLoading} />
      <AiGlowBorder
        className={composer.exactPerimeter}
        aria-hidden="true"
        data-studio-composer-shader={phase}
        state="thinking"
        palette={edgePalette[scheme]}
        still={phase === "idle"}
      >
        <span className={composer.exactPerimeterBounds} />
      </AiGlowBorder>
    </div>
  );
}
