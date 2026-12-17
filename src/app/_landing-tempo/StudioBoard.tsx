"use client";

import { useEffect, useRef, useState } from "react";
import {
  ArrowLeft,
  Check,
  Clapperboard,
  Layers,
  Pause,
  Play,
  RotateCcw,
  Sparkles,
} from "./icons";
import { usePaused } from "./MotionProvider";
import { Editor } from "./studio/Editor";
import { Poster } from "./studio/Poster";
import {
  directions,
  durations,
  ease,
  enter,
  progress,
  referenceArtwork,
  references,
  startSession,
  tick,
  type Session,
  type Stage,
} from "./studio/model";
import styles from "./studio/studio.module.css";

const stages: Stage[] = ["brief", "drafts", "editor", "preview"];
const names = ["Brief", "Titles", "Edit", "Review"];

function manual(session: Session) {
  return session.tour
    ? {
        ...session,
        tour: false,
        playing: session.stage === "preview" && session.playing,
      }
    : session;
}

export function StudioBoard() {
  const [s, set] = useState(() => startSession(false));
  const root = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState(false);
  const paused = usePaused();
  const { stage, draft, scenes, elapsed, reference, playing, tour } = s;
  const running = stage === "running";
  const current = stages.indexOf(running ? "drafts" : stage);
  const ready = stage === "drafts";
  const takeover = () => set(manual);
  const go = (stage: Stage) =>
    set((prev) => {
      const next = enter(manual(prev), stage);
      return paused && stage === "preview"
        ? { ...next, elapsed: durations.preview, playing: false }
        : next;
    });
  const playingPreview = playing && !paused;
  const active = playingPreview && visible;
  const previewLayers = scenes[draft];

  // The title options are already prepared; interrupted motion never blocks access.
  if (paused && running && !tour) set(enter(s, "drafts"));

  useEffect(() => {
    const element = root.current;
    if (!element) return;
    let inFrame = false;
    const sync = () => setVisible(inFrame && !document.hidden);
    const observer = new IntersectionObserver(
      ([entry]) => {
        inFrame = Boolean(entry && entry.isIntersecting && entry.intersectionRatio >= 0.12);
        sync();
      },
      { threshold: 0.12 },
    );
    observer.observe(element);
    document.addEventListener("visibilitychange", sync);
    return () => {
      observer.disconnect();
      document.removeEventListener("visibilitychange", sync);
    };
  }, []);

  useEffect(() => {
    if (!active) return;
    let start = performance.now();
    let id: number;
    function advance(time: number) {
      const delta = time - start;
      if (delta >= 1000 / 30) {
        set((prev) => tick(prev, delta));
        start = time;
      }
      id = requestAnimationFrame(advance);
    }
    id = requestAnimationFrame(advance);
    return () => cancelAnimationFrame(id);
  }, [active]);

  function choose(index: number) {
    set((prev) => ({ ...manual(prev), reference: index }));
  }

  function showTitleOptions() {
    set((prev) => {
      const next = enter(manual(prev), "running");
      return paused ? enter(next, "drafts") : next;
    });
  }

  return (
    <div
      ref={root}
      role="region"
      aria-label="Guest Studio preview, fictional release, no draft is saved"
      className={styles.studio}
      data-stage={stage}
      data-paused={paused || (tour && !playing)}
    >
      <div className={styles.top}>
        <span className={styles.brand}>
          <Clapperboard size={18} />
          Guest Studio preview
        </span>
        <ol className={styles.steps}>
          {stages.map((key, i) => (
            <li key={key} aria-current={current === i ? "step" : undefined}>
              {i > 0 && <span aria-hidden="true">/</span>}
              {names[i]}
            </li>
          ))}
        </ol>
        <div className={styles.controls}>
          {tour && !paused && (
            <button
              onClick={() =>
                set((prev) => ({ ...prev, playing: !prev.playing }))
              }
              aria-label={playing ? "Pause tour" : "Resume tour"}
            >
              {playing ? (
                <Pause size={13} fill="currentColor" />
              ) : (
                <Play size={13} fill="currentColor" />
              )}
              {playing ? "Pause tour" : "Resume tour"}
            </button>
          )}
          {!tour && !paused && stage === "brief" && (
            <button onClick={() => set(startSession(true))}>
              <Play size={13} />
              Start tour
            </button>
          )}
          <button
            onClick={() => set(startSession(false))}
            aria-label="Reset preview"
            title="Reset preview"
          >
            <RotateCcw size={16} />
          </button>
        </div>
      </div>

      {stage === "brief" && (
        <div className={styles.brief}>
          <div className={styles.visuals}>
            <div className={styles.deck}>
              {references.map((item, i) => {
                const poster = referenceArtwork(i);
                return (
                  <button
                  key={item.id}
                  aria-label={"Use " + item.label + " direction" + (poster ? "" : " (image unavailable)")}
                  aria-pressed={i === reference}
                  onClick={() => choose(i)}
                  onFocus={takeover}
                  style={{
                    backgroundImage: poster ? `url(${JSON.stringify(poster)})` : undefined,
                    backgroundColor: poster ? undefined : item.color,
                    rotate: (i - 2) * 5 + "deg",
                    translate: "0 " + (i - 2) ** 2 * 1.5 + "cqw",
                  }}
                >
                  {reference === i && (
                    <span>
                      <Check size={14} strokeWidth={3} />
                    </span>
                  )}
                  </button>
                );
              })}
            </div>
            <span>Choose a visual direction</span>
          </div>
          <form
            className={styles.prompt}
            onSubmit={(e) => {
              e.preventDefault();
              showTitleOptions();
            }}
          >
            <textarea
              aria-label="Prepared fictional release brief"
              readOnly
              value={
                tour && !paused
                  ? s.brief.slice(0, Math.floor(elapsed / 43))
                  : s.brief
              }
              onFocus={takeover}
            />
            <div>
              <span>Fictional. Nothing saved.</span>
              <button
                type="submit"
                className={styles.primary}
                onFocus={takeover}
              >
                <Sparkles size={16} />
                See title options
              </button>
            </div>
          </form>
        </div>
      )}

      {(running || ready) && (
        <div className={styles.results}>
          <div className={styles.drafts}>
            {scenes.map((scene, i) => {
              const value = running ? progress(elapsed, i) : 1;
              const selected = ready && draft === i;
              const placed =
                running && !paused ? ease((elapsed - i * 180) / 820) : 1;
              return (
                <button
                  key={i}
                  className={styles.draft}
                  aria-label={"Select prepared title option: " + directions[i]}
                  aria-pressed={selected}
                  disabled={running}
                  onFocus={() => {
                    if (ready) takeover();
                  }}
                  onClick={() =>
                    set((prev) => ({
                      ...manual(prev),
                      draft: i,
                      active: "title",
                    }))
                  }
                >
                  <span
                    className={styles.thumb}
                    style={
                      placed < 1
                        ? {
                            translate:
                              (1 - i) * (1 - placed) * 56 +
                              "% " +
                              (1 - placed) * 22 +
                              "px",
                            rotate: (i - 1) * (1 - placed) * 9 + "deg",
                            opacity: 0.24 + placed * 0.76,
                          }
                        : undefined
                    }
                  >
                    <span
                      style={
                        value < 1
                          ? {
                              filter: "blur(" + (1 - value) * 18 + "px)",
                              opacity: 0.2 + value * 0.8,
                              transform:
                                "scale(" + (1 + (1 - value) * 0.18) + ")",
                            }
                          : undefined
                      }
                    >
                      <Poster draft={i} layers={scene} reference={reference} />
                    </span>
                    {selected && (
                      <span className={styles.tick}>
                        <Check size={14} strokeWidth={3} />
                      </span>
                    )}
                    {value < 1 && (
                      <span
                        className={styles.progress}
                        aria-hidden="true"
                        style={{ width: value * 100 + "%" }}
                      />
                    )}
                  </span>
                  <span className={styles.label}>
                    <span>0{i + 1}</span>
                    {directions[i]}
                  </span>
                </button>
              );
            })}
          </div>
          <div className={styles.bottom}>
            <button className={styles.back} onClick={() => go("brief")}>
              <ArrowLeft size={16} />
              Brief
            </button>
            <span role={tour ? undefined : "status"}>
              {running ? "Showing prepared options…" : "Choose an example title"}
            </span>
            <button
              className={styles.primary}
              disabled={running}
              onFocus={takeover}
              onClick={() => go("editor")}
            >
              <Layers size={16} />
              Edit preview
            </button>
          </div>
        </div>
      )}

      {stage === "editor" && (
        <div
          className={styles.editing}
          onPointerDownCapture={takeover}
          onFocusCapture={takeover}
        >
          <Editor session={s} update={set} />
          <div className={styles.bottom}>
            <button className={styles.back} onClick={() => go("drafts")}>
              <ArrowLeft size={16} />
              Titles
            </button>
            <span>Drag a preview layer or use arrow keys</span>
            <button className={styles.primary} onClick={() => go("preview")}>
              <Play fill="currentColor" size={14} />
              Review preview
            </button>
          </div>
        </div>
      )}

      {stage === "preview" && previewLayers && (
        <div className={styles.preview}>
          <div className={styles.film}>
            <Poster
              reference={reference}
              draft={draft}
              layers={previewLayers}
              time={elapsed}
            />
          </div>
          <div className={styles.bottom}>
            <button
              className={styles.back}
              aria-label="Back to editor"
              onClick={() => go("editor")}
            >
              <ArrowLeft size={16} />
              Edit
            </button>
            <div className={styles.transport}>
              <button
                disabled={paused}
                title={paused ? "Resume page motion to play" : undefined}
                aria-label={
                  paused
                    ? "Resume page motion to play"
                    : playingPreview
                      ? "Pause preview"
                      : "Play preview"
                }
                onClick={() =>
                  set((prev) => ({
                    ...manual(prev),
                    playing: !prev.playing,
                    elapsed:
                      prev.elapsed === durations.preview ? 0 : prev.elapsed,
                  }))
                }
              >
                {playingPreview ? (
                  <Pause size={15} fill="currentColor" />
                ) : (
                  <Play size={15} fill="currentColor" />
                )}
              </button>
              <input
                type="range"
                min={0}
                max={durations.preview}
                aria-label="Preview position"
                value={Math.round(elapsed)}
                onPointerDown={() =>
                  set((prev) => ({ ...manual(prev), playing: false }))
                }
                onChange={(e) => {
                  const elapsed = Number(e.target.value);
                  set((prev) => ({ ...manual(prev), elapsed, playing: false }));
                }}
              />
              <span>{(elapsed / 1000).toFixed(1)}s</span>
              <button
                aria-label={paused ? "Show finished frame" : "Replay preview"}
                title={paused ? "Show finished frame" : "Replay preview"}
                onClick={() => go("preview")}
              >
                <RotateCcw size={16} />
              </button>
            </div>
            <span>In Studio, approve your copy before export.</span>
          </div>
        </div>
      )}
    </div>
  );
}
