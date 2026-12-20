"use client";

import { useLayoutEffect, useRef } from "react";

type Stage = "brief" | "copy" | "review";
type Box = { x: number; y: number; width: number };
type Snapshot = { stage: Stage; brief: Box | null; work: Box | null; titles: Box | null };

const desktopMotion = "(min-width: 62rem) and (prefers-reduced-motion: no-preference)";
const ease = "cubic-bezier(.22,.72,.25,1)";
const duration = 280;

function measure(element: HTMLElement | null): Box | null {
  const rect = element?.getBoundingClientRect();
  return rect && rect.width && rect.height
    ? { x: rect.left + window.scrollX, y: rect.top + window.scrollY, width: rect.width }
    : null;
}

export function useStudioTrayMotion(stage: Stage) {
  const brief = useRef<HTMLDivElement>(null);
  const work = useRef<HTMLDivElement>(null);
  const titles = useRef<HTMLElement>(null);
  const snapshot = useRef<Snapshot | null>(null);
  const animations = useRef<Animation[]>([]);

  function capture(next: Stage) {
    if (next === stage || !window.matchMedia(desktopMotion).matches) return;
    // Capture the actual layout, including a partially complete movement if interrupted.
    snapshot.current = { stage, brief: measure(brief.current), work: measure(work.current), titles: measure(titles.current) };
    animations.current.forEach(animation => animation.cancel());
    animations.current = [];
  }

  useLayoutEffect(() => {
    const previous = snapshot.current;
    snapshot.current = null;
    if (!previous || previous.stage === stage || !window.matchMedia(desktopMotion).matches) return;

    function move(element: HTMLElement | null, first: Box | null, topLayer = false) {
      const last = measure(element);
      if (!element || !first || !last || typeof element.animate !== "function") return;
      const dx = first.x - last.x;
      const dy = first.y - last.y;
      if (Math.abs(dx) + Math.abs(dy) + Math.abs(first.width - last.width) < 1) return;
      const zIndex = topLayer ? "4" : "1";

      // Geometric interpolation keeps this the same painted/editable element.
      // A transform on the Brief would reparent its viewport-fixed model picker.
      animations.current.push(element.animate([
        { left: `${dx}px`, top: `${dy}px`, width: `${first.width}px`, zIndex },
        { left: "0px", top: "0px", width: `${last.width}px`, zIndex },
      ], { duration, easing: ease }));
    }

    function reveal(element: HTMLElement | null) {
      const last = measure(element);
      if (!element || !last || typeof element.animate !== "function") return;
      const viewportRight = window.scrollX + document.documentElement.clientWidth;
      // Enter from the right but never grow the page's horizontal scroll range.
      const inset = Math.min(64, Math.max(0, viewportRight - last.x - last.width - 6));
      animations.current.push(element.animate([
        { opacity: .1, left: `${inset}px` },
        { opacity: 1, left: "0px" },
      ], { duration, easing: ease }));
    }

    move(brief.current, previous.brief, true);
    if (stage === "review") {
      // On wide desktops the compact Titles window begins at the exact old editor edge.
      const nextTitles = measure(titles.current);
      const nextWork = measure(work.current);
      if (nextTitles && nextWork && Math.abs(nextTitles.y - nextWork.y) < 8) move(titles.current, previous.work);
      else reveal(titles.current);
      reveal(work.current);
    } else if (stage === "copy") {
      const nextWork = measure(work.current);
      if (previous.titles && nextWork && Math.abs(previous.titles.y - nextWork.y) < 8) move(work.current, previous.titles);
      else reveal(work.current);
    }
  }, [stage]);

  useLayoutEffect(() => {
    const media = window.matchMedia(desktopMotion);
    function stopAnimations() {
      animations.current.forEach(animation => animation.cancel());
      animations.current = [];
    }
    media.addEventListener("change", stopAnimations);
    return () => {
      media.removeEventListener("change", stopAnimations);
      stopAnimations();
    };
  }, []);

  return { brief, work, titles, capture };
}
