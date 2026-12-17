"use client";

import { useEffect, useRef, useState, type CSSProperties } from "react";
import Image from "next/image";
import { arcSlot, films, wrapIndex } from "./films";
import { MotionSwitch, usePaused, useVisible } from "./MotionProvider";

function frame(index: number, position: number) {
  const { slot, crop, spread } = arcSlot(index, position);
  return {
    "--slot": slot,
    "--spread": spread,
    "--crop": crop,
    "--drop": (4 * slot * slot + 4 * Math.abs(slot)) + "%",
  } as CSSProperties;
}

function place(strip: HTMLUListElement, position: number) {
  for (let i = 0; i < strip.children.length; i++) {
    const slide = strip.children[i] as HTMLElement;
    for (const [name, value] of Object.entries(frame(i, position))) {
      slide.style.setProperty(name, String(value));
    }
  }
}

function Clip({ film }: { film: (typeof films)[number] }) {
  const video = useRef<HTMLVideoElement>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    const media = video.current;
    if (!media) return;
    let live = true;
    void media.play().catch(() => { if (live) setFailed(true); });
    return () => {
      live = false;
      media.pause();
    };
  }, []);
  return failed ? null : (
    <video ref={video} src={film.video} poster={film.poster} aria-hidden="true" muted playsInline loop
      disablePictureInPicture disableRemotePlayback preload="none" onError={() => setFailed(true)} />
  );
}

export function ReleaseCarousel() {
  const strip = useRef<HTMLUListElement>(null);
  const touch = useRef<{ x: number; y: number } | null>(null);
  const phase = useRef(0);
  const pose = useRef(0);
  const settleRaf = useRef(0);
  const current = useRef(0);
  const [selected, setSelected] = useState(0);
  const [reading, setReading] = useState(false);
  const paused = usePaused();
  const visible = useVisible(strip);
  const running = visible && !paused && !reading;

  useEffect(() => {
    const list = strip.current;
    if (!list || !running) return;
    // Preserve the gentle scroll lift of Tempo’s outer frames. Only read
    // geometry on scroll/resize, never during the continuous animation.
    const lift = () => {
      const rect = list.getBoundingClientRect();
      const start = window.innerHeight * .52;
      const progress = Math.min(1, Math.max(0, (start - rect.top) / (start + rect.height)));
      list.style.setProperty("--rise", Math.min(65, rect.height * .18) * progress + "px");
    };
    lift();
    window.addEventListener("scroll", lift, { passive: true });
    window.addEventListener("resize", lift);
    let previous: number | undefined;
    let handle: number;
    function advance(now: number) {
      if (!list) return;
      const delta = previous === undefined ? 0 : Math.min(now - previous, 64);
      previous = now;
      if (settleRaf.current) {
        handle = requestAnimationFrame(advance);
        return;
      }
      phase.current = wrapIndex(phase.current + delta / 6800);
      // Drift slowly through a centered shot, then accelerate into the next.
      const turn = 2 * Math.PI;
      const position = phase.current - 0.52 * Math.sin(phase.current * turn) / turn;
      pose.current = position;
      place(list, position);
      const nearest = wrapIndex(Math.round(position));
      if (nearest !== current.current) {
        current.current = nearest;
        setSelected(nearest);
      }
      handle = requestAnimationFrame(advance);
    }
    handle = requestAnimationFrame(advance);
    return () => {
      cancelAnimationFrame(handle);
      window.removeEventListener("scroll", lift);
      window.removeEventListener("resize", lift);
    };
  }, [running]);

  useEffect(() => () => cancelAnimationFrame(settleRaf.current), []);

  useEffect(() => {
    if ((!paused && visible) || !settleRaf.current) return;
    cancelAnimationFrame(settleRaf.current);
    settleRaf.current = 0;
    phase.current = pose.current = current.current;
    if (strip.current) place(strip.current, pose.current);
  }, [paused, visible]);

  function show(index: number) {
    const next = wrapIndex(index);
    const from = pose.current;
    // Use the same signed arc as the clicked card, including across the seam.
    const distance = arcSlot(next, from).slot;
    cancelAnimationFrame(settleRaf.current);
    settleRaf.current = 0;
    current.current = next;
    setSelected(next);
    const list = strip.current;
    if (!list || paused || Math.abs(distance) < .001) {
      phase.current = pose.current = next;
      if (list) place(list, next);
      return;
    }

    let start: number | undefined;
    function settle(now: number) {
      if (!list) return;
      start ??= now;
      const progress = Math.min(1, (now - start) / 300);
      const eased = 1 - (1 - progress) ** 3;
      pose.current = from + distance * eased;
      place(list, pose.current);
      if (progress < 1) {
        settleRaf.current = requestAnimationFrame(settle);
      } else {
        phase.current = pose.current = next;
        settleRaf.current = 0;
      }
    }
    settleRaf.current = requestAnimationFrame(settle);
  }

  return (
    <div className="studies" role="region" aria-roledescription="carousel" aria-label="Release studies"
      aria-describedby="study-instructions" tabIndex={0}
      onFocus={event => {
        if (event.target === event.currentTarget) {
          setReading(true);
        }
      }}
      onBlur={event => {
        if (!event.currentTarget.contains(event.relatedTarget)) setReading(false);
      }}
      onKeyDown={event => {
        if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
        event.preventDefault();
        setReading(true);
        show(current.current + (event.key === "ArrowRight" ? 1 : -1));
      }}>
      <p className="sr-only" id="study-instructions">Use left and right arrow keys or swipe to browse the five covers.</p>
      <ul ref={strip} className="strip"
        onTouchStart={event => {
          const start = event.touches[0];
          touch.current = start && event.touches.length === 1 ? { x: start.clientX, y: start.clientY } : null;
        }}
        onTouchCancel={() => { touch.current = null; }}
        onTouchEnd={event => {
          const start = touch.current;
          const end = event.changedTouches[0];
          touch.current = null;
          if (!start || !end) return;
          const dx = end.clientX - start.x;
          if (Math.abs(dx) > Math.max(40, Math.abs(end.clientY - start.y))) show(current.current + (dx > 0 ? -1 : 1));
        }}>
        {films.map((film, index) => (
          <li className="slide" key={film.id} style={frame(index, 0)}>
            <button type="button" className="film-poster" aria-label={"Show " + film.name} tabIndex={-1}
              aria-pressed={selected === index} onClick={() => show(index)}>
              <Image src={film.poster} fill alt="" unoptimized loading={index === 0 ? "eager" : "lazy"} />
              {running && selected === index && <Clip film={film} />}
              <span className="film-title">{film.name}</span>
            </button>
          </li>
        ))}
      </ul>
      <span className="sr-only" aria-live={running ? "off" : "polite"} aria-atomic="true">
        {selected + 1} of {films.length}. {films[selected]?.name}. {films[selected]?.description}
      </span>
      <MotionSwitch />
    </div>
  );
}
