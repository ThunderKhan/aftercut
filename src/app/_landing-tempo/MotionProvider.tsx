"use client";

import { createContext, useContext, useEffect, useState, useSyncExternalStore, type RefObject } from "react";
import { Pause, Play } from "./icons";

const query = "(prefers-reduced-motion: reduce)";
function subscribe(update: () => void) {
  const media = matchMedia(query);
  media.addEventListener("change", update);
  return () => media.removeEventListener("change", update);
}
const Motion = createContext({ paused: true, reduced: true, toggle: () => {} });

export function useMotion() { return useContext(Motion); }
export function usePaused() { return useMotion().paused; }

// Static until both the tab and the section are visible. No observer means
// visitors can still navigate the posters and complete every preview step.
export function useVisible(ref: RefObject<HTMLElement | null>, threshold = 0) {
  const [visible, setVisible] = useState(false);
  useEffect(() => {
    const element = ref.current;
    if (!element || typeof IntersectionObserver === "undefined") return;
    let inView = false;
    const sync = () => setVisible(inView && document.visibilityState === "visible");
    const observer = new IntersectionObserver(([entry]) => {
      inView = Boolean(entry?.isIntersecting && entry.intersectionRatio >= threshold);
      sync();
    }, { threshold });
    observer.observe(element);
    document.addEventListener("visibilitychange", sync);
    return () => {
      observer.disconnect();
      document.removeEventListener("visibilitychange", sync);
    };
  }, [ref, threshold]);
  return visible;
}

export function MotionProvider({ children }: { children: React.ReactNode }) {
  const reduced = useSyncExternalStore(subscribe,
    () => typeof IntersectionObserver === "undefined" || matchMedia(query).matches,
    () => true,
  );
  const [manual, setManual] = useState(false);
  const paused = reduced || manual;
  return (
    <Motion.Provider value={{ paused, reduced, toggle: () => setManual(value => !value) }}>
      <div data-paused={paused} data-static={reduced} className="site-shell tempo-landing">{children}</div>
    </Motion.Provider>
  );
}

export function MotionSwitch() {
  const { paused, reduced, toggle } = useMotion();
  if (reduced) return null;
  const label = paused ? "Resume page motion" : "Pause page motion";
  return (
    <button type="button" className="motion-switch" onClick={toggle} aria-label={label} title={label}>
      {paused ? <Play size={16} fill="currentColor" /> : <Pause size={16} fill="currentColor" />}
      <span>{paused ? "Resume motion" : "Pause motion"}</span>
    </button>
  );
}
