"use client";

import dynamic from "next/dynamic";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import grid from "./brief-grid.module.css";
import composer from "./guest-project-create.module.css";

const PewterObsidianGrid = dynamic(() => import("./vendor/pewter-obsidian-grid"), { ssr: false });
const AiGlowBorder = dynamic(() => import("./vendor/honest-ai-glow-border"), { ssr: false });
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

export function BriefExactBackdrop({ quiet }: { quiet: boolean }) {
  const lowMotion = useSyncExternalStore(watchMotion, getMotion, server);
  const forcedColors = useSyncExternalStore(watchForced, getForced, server);
  const [settled, setSettled] = useState(false);
  const backdrop = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const surface = backdrop.current;
    if (!surface || forcedColors || lowMotion || quiet || settled) return;
    // A slow first WebGL compile must not use all of the motion budget before
    // the supplied shader has rendered anything. The grid is already usable.
    const canvasReady = () => surface.querySelector('canvas[data-shader-ready="true"]');
    let timer: number | undefined;
    const start = () => {
      if (!canvasReady() || timer !== undefined) return;
      observer.disconnect();
      timer = window.setTimeout(() => setSettled(true), 4800);
    };
    const observer = new MutationObserver(start);
    observer.observe(surface, { attributes: true, attributeFilter: ["data-shader-ready"], childList: true, subtree: true });
    start();
    return () => {
      observer.disconnect();
      window.clearTimeout(timer);
    };
  }, [forcedColors, lowMotion, quiet, settled]);

  const paused = lowMotion || quiet || settled;
  return (
    <div className={grid.grid} data-studio-brief-grid="" aria-hidden="true">
      {!forcedColors && <div className={grid.pewter} ref={backdrop} data-studio-exact-pewter={paused ? "still" : "play"}>
        <PewterObsidianGrid paused={paused} />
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
    <div className={composer.exactPerimeterClip} ref={perimeter} aria-hidden="true">
      <span className={composer.exactPerimeterLoading} />
      <AiGlowBorder
        className={composer.exactPerimeter}
        aria-hidden="true"
        data-studio-composer-shader={phase}
        state="thinking"
        still={phase === "idle"}
      >
        <span className={composer.exactPerimeterBounds} />
      </AiGlowBorder>
    </div>
  );
}
