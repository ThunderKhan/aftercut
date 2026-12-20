import { useEffect, useRef, useState, type CSSProperties } from "react";
import styles from "./brief-crew-preview.module.css";

export type BriefCrewState = "idle" | "still" | "dismissed";

type Crossing = readonly [
  role: "camera" | "sound" | "case" | "slate" | "tripod" | "reel",
  depth: "far" | "mid" | "near",
  start: number, seconds: number, leftward?: boolean, desktopOnly?: boolean,
];

// Arrange the first frame like a real set already in motion. Independent phases
// and durations keep individual people entering and leaving between crossings.
const crossings: readonly Crossing[] = [
  ["case", "far", .06, 36, false, true],
  ["sound", "far", .21, 38, true],
  ["camera", "far", .35, 34, false, true],
  ["tripod", "far", .49, 32, true],
  ["slate", "far", .64, 39, true, true],
  ["reel", "far", .78, 35, false, true],
  ["camera", "far", .95, 41, true, true],
  ["slate", "mid", .08, 25, true],
  ["sound", "mid", .20, 29, false, true],
  ["reel", "mid", .32, 23, false],
  ["case", "mid", .47, 26, true, true],
  ["camera", "mid", .59, 28, false, true],
  ["tripod", "mid", .72, 24, true],
  ["sound", "mid", .91, 27, false, true],
  ["camera", "near", .17, 17],
  ["sound", "near", .29, 19, false, true],
  ["slate", "near", .44, 16, true],
  ["case", "near", .58, 20, true],
  ["tripod", "near", .73, 21, false, true],
  ["reel", "near", .86, 18, false],
];

export function BriefCrewPreview({ state }: { state: BriefCrewState }) {
  const scene = useRef<HTMLDivElement>(null);
  const [paused, setPaused] = useState(false);
  const [visible, setVisible] = useState(true);
  const dismissed = state === "dismissed";
  useEffect(() => {
    if (dismissed || !scene.current) return;
    let onScreen = true;
    const sync = () => setVisible(onScreen && !document.hidden);
    const observer = new IntersectionObserver(([entry]) => {
      onScreen = entry?.isIntersecting ?? false;
      sync();
    });
    observer.observe(scene.current);
    document.addEventListener("visibilitychange", sync);
    sync();
    return () => {
      observer.disconnect();
      document.removeEventListener("visibilitychange", sync);
    };
  }, [dismissed]);
  const moving = state === "idle" && !paused && visible;

  return (
    <>
    <div className={styles.preview} hidden={dismissed} data-brief-crew-preview={state} data-crew-motion={moving ? "play" : "pause"}>
      <div ref={scene} className={styles.scene} aria-hidden="true" data-brief-crew-art="">
        {crossings.map(([role, depth, position, seconds, leftward, desktopOnly]) => (
          <div className={styles.person} key={depth + position} data-crew-role={role} data-depth={depth}
            data-leftward={leftward || undefined} data-desktop={desktopOnly || undefined}
            style={{
              "--phase": position,
              "--crossing": seconds + "s",
              "--elapsed": -(leftward ? 1 - position : position) * seconds + "s",
            } as CSSProperties}>
            <span className={styles.cutout} />
          </div>
        ))}
      </div>
    </div>
    {state === "idle" && <button type="button" className={styles.motionButton}
        aria-label={paused ? "Play crew animation" : "Pause crew animation"}
        title={paused ? "Play crew animation" : "Pause crew animation"}
        onClick={() => setPaused(current => !current)}>
        <svg viewBox="0 0 16 16" width="15" height="15" aria-hidden="true" fill="currentColor" focusable="false">
          {paused ? <path d="M5.5 3.5 12 8l-6.5 4.5z" /> : <path d="M4.75 3.5h2v9h-2zm4.5 0h2v9h-2z" />}
        </svg>
    </button>}
    </>
  );
}
