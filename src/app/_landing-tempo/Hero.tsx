"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { films, offset, reel } from "./films";
import { usePaused } from "./MotionProvider";

export function Hero() {
  const [mediaFailed, setMediaFailed] = useState(false);
  const [platformHint, setPlatformHint] = useState<"closed" | "temporary" | "pinned">("closed");
  const description = useRef<HTMLParagraphElement>(null);
  const platformTrigger = useRef<HTMLButtonElement>(null);
  const touchFocus = useRef(false);
  const strip = useRef<HTMLDivElement>(null);
  const video = useRef<HTMLVideoElement>(null);
  const paused = usePaused();
  const staticMode = paused || mediaFailed || !reel.video;
  const platformOpen = platformHint !== "closed";

  useEffect(() => {
    if (!platformOpen) return;
    function dismissWithEscape(event: KeyboardEvent) {
      if (event.key === "Escape") setPlatformHint("closed");
    }
    function dismissOutside(event: PointerEvent) {
      if (event.target instanceof Node && !description.current?.contains(event.target)) setPlatformHint("closed");
    }
    document.addEventListener("keydown", dismissWithEscape);
    document.addEventListener("pointerdown", dismissOutside);
    return () => {
      document.removeEventListener("keydown", dismissWithEscape);
      document.removeEventListener("pointerdown", dismissOutside);
    };
  }, [platformOpen]);

  useEffect(() => {
    const element = video.current;
    const region = strip.current;
    if (staticMode || !element || !region) return;
    if (typeof IntersectionObserver === "undefined") {
      let cancelled = false;
      queueMicrotask(() => { if (!cancelled) setMediaFailed(true); });
      return () => { cancelled = true; };
    }
    let visible = false;
    let active = true;
    const sync = () => {
      if (visible && !document.hidden) {
        void element.play().catch((error: unknown) => {
          if (active && !(error instanceof DOMException && error.name === "AbortError")) {
            setMediaFailed(true);
          }
        });
      } else {
        element.pause();
      }
    };
    const observer = new IntersectionObserver(([entry]) => {
      visible = Boolean(entry?.isIntersecting && entry.intersectionRatio >= 0.25);
      sync();
    }, { threshold: 0.25 });
    observer.observe(region);
    document.addEventListener("visibilitychange", sync);
    return () => {
      active = false;
      observer.disconnect();
      document.removeEventListener("visibilitychange", sync);
      element.pause();
    };
  }, [staticMode]);

  function revealPlatformHint() {
    setPlatformHint(mode => mode === "pinned" ? mode : "temporary");
  }

  return (
    <section className="hero">
      <h1><span>Cut</span> <span>to</span> <em>release.<svg viewBox="0 0 363 32" preserveAspectRatio="none" aria-hidden="true"><path d="M5 25 Q160 -4 355 16 Q224 9 81 27" fill="none" stroke="currentColor" strokeWidth="5.5" strokeLinecap="round" strokeLinejoin="round" pathLength="1" /></svg></em></h1>
      <p className="hero-description" ref={description} onPointerLeave={event => {
        if (event.pointerType !== "touch" && document.activeElement !== platformTrigger.current) {
          setPlatformHint(mode => mode === "temporary" ? "closed" : mode);
        }
      }}>
        Connect an AI provider to turn a song or film topic into{" "}
        <button type="button" className="platform-term" ref={platformTrigger}
          aria-expanded={platformOpen} aria-controls="tempo-platform-explanation" aria-describedby="tempo-platform-explanation"
          onFocus={event => { if (!touchFocus.current && event.currentTarget.matches(":focus-visible")) revealPlatformHint(); }}
          onBlur={() => { touchFocus.current = false; setPlatformHint("closed"); }}
          onPointerEnter={event => { if (event.pointerType !== "touch") revealPlatformHint(); }}
          onPointerDown={event => { touchFocus.current = event.pointerType === "touch"; }}
          onPointerCancel={() => { touchFocus.current = false; }}
          onClick={() => {
            touchFocus.current = false;
            setPlatformHint(mode => mode === "closed" ? "pinned" : "closed");
          }}>
          YouTube
        </button>{" "}titles, a description and a hashtag.
        <span className="platform-explanation" id="tempo-platform-explanation" role="tooltip" hidden={!platformOpen}>
          AI generation requires a configured provider. Guest drafts never call AI. Aftercut prepares the copy, not the upload.
        </span>
      </p>
      <div className="actions">
        <Link className="btn" href="/studio/new">Open Studio</Link>
        <Link className="btn light" href="#guest-preview">See how it works</Link>
      </div>
      <div className="strip hero-studies" ref={strip} role="region" aria-label="Release studies">
        {!staticMode ? (
          <>
            <div className="slide hero-reel" data-slot="0">
              <video ref={video} src={reel.video ?? undefined} poster={reel.poster ?? undefined}
                aria-label="Silent reel of all five Aftercut release studies"
                muted loop playsInline preload="none" onError={() => setMediaFailed(true)} />
            </div>
            {films.slice(1).map((film, i) => (
              <div className="slide" key={film.id} data-slot={offset(i + 1, 0)} aria-hidden="true">
                <div className="film-poster">
                  <span className="poster-art" style={{ backgroundImage: film.poster ? `url(${film.poster})` : undefined }} />
                  <span className="film-title">{film.name}</span>
                </div>
              </div>
            ))}
          </>
        ) : (
          <ul className="hero-still-studies" aria-label="All five Aftercut release studies" tabIndex={0}>
            {films.map(film => (
              <li key={film.id}>
                <div className="film-poster">
                  <span className="poster-art" style={{ backgroundImage: film.poster ? `url(${film.poster})` : undefined }} />
                  <span className="film-title">{film.name}</span>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}
