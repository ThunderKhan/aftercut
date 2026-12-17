"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { ReleaseCarousel } from "./ReleaseCarousel";

export function Hero() {
  const [platformHint, setPlatformHint] = useState<"closed" | "temporary" | "pinned">("closed");
  const platformTrigger = useRef<HTMLButtonElement>(null);
  const touchFocus = useRef(false);
  const platformOpen = platformHint !== "closed";
  useEffect(() => {
    if (!platformOpen) return;
    function dismissWithEscape(event: KeyboardEvent) {
      if (event.key === "Escape") setPlatformHint("closed");
    }
    function dismissOutside(event: PointerEvent) {
      if (event.target instanceof Node && !platformTrigger.current?.contains(event.target)) setPlatformHint("closed");
    }
    document.addEventListener("keydown", dismissWithEscape);
    document.addEventListener("pointerdown", dismissOutside);
    return () => {
      document.removeEventListener("keydown", dismissWithEscape);
      document.removeEventListener("pointerdown", dismissOutside);
    };
  }, [platformOpen]);

  function revealPlatformHint() {
    setPlatformHint(mode => mode === "pinned" ? mode : "temporary");
  }

  return (
    <section className="hero">
      <h1><span>From brief</span> <span>to</span> <em>release.<svg viewBox="0 0 363 32" preserveAspectRatio="none" aria-hidden="true"><path d="M5 25 Q160 -4 355 16 Q224 9 81 27" fill="none" stroke="currentColor" strokeWidth="5.5" strokeLinecap="round" strokeLinejoin="round" pathLength="1" /></svg></em></h1>
      <p className="hero-description" onPointerLeave={event => {
        if (event.pointerType !== "touch" && document.activeElement !== platformTrigger.current) {
          setPlatformHint(mode => mode === "temporary" ? "closed" : mode);
        }
      }}>
        Finished the song or film but staring at a blank title field? Give Aftercut a short brief and connect your AI provider for five{" "}
        <button type="button" className="platform-term" ref={platformTrigger}
          aria-expanded={platformOpen} aria-controls="tempo-platform-explanation" aria-describedby="tempo-platform-explanation"
          onFocus={event => { if (!touchFocus.current && event.currentTarget.matches(":focus-visible")) revealPlatformHint(); }}
          onBlur={() => { touchFocus.current = false; setPlatformHint("closed"); }}
          onPointerEnter={event => { if (event.pointerType !== "touch") revealPlatformHint(); }}
          onPointerDown={event => { touchFocus.current = event.pointerType === "touch"; }}
          onPointerCancel={() => { touchFocus.current = false; }}
          onClick={() => {
            touchFocus.current = false;
            setPlatformHint(mode => mode === "pinned" ? "closed" : "pinned");
          }}>
          {/* Approved inline placement. Direct vector export of the full-color
              Almost Black digital master from https://brand.youtube/youtube-logo/ */}
          <Image src="/landing-tempo/youtube-logo.svg" alt="YouTube" width={818} height={275}
            loading="eager" unoptimized draggable={false} />
          <span className="platform-label">YouTube</span>
        </button>{" "}title options, a description, and a hashtag. Edit the copy before you post.
        <span className="platform-explanation" id="tempo-platform-explanation" role="tooltip" hidden={!platformOpen}>
          Aftercut prepares the words. You upload the video and publish it yourself.
        </span>
      </p>
      <div className="actions">
        <Link className="btn" href="/studio/new" prefetch={false}>Open Studio</Link>
        <a className="btn light" href="#guest-preview">See how it works</a>
      </div>
      <ReleaseCarousel />
    </section>
  );
}
