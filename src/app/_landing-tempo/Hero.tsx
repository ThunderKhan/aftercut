"use client";

import { useRef, useState } from "react";
import { motion, useScroll, useTransform } from "motion/react";
import Link from "next/link";
import { ArrowUpRight, ArrowLeft, ArrowRight, Play } from "./icons";
import { films, offset, reel, wrapIndex } from "./films";
import { Player, Screen } from "./Player";
import { usePaused } from "./MotionProvider";

export function Hero() {
  const [current, set] = useState(0), [showReel, show] = useState(false);
  const start = useRef(0), strip = useRef<HTMLDivElement>(null);
  const reelTrigger = useRef<HTMLButtonElement>(null);
  const step = (by: number) => set(c => wrapIndex(c + by, films.length));
  const { scrollYProgress } = useScroll({ target: strip, offset: ["start 52%", "end start"] });
  const rise = useTransform(scrollYProgress, [0, 1], [0, -65]);
  const paused = usePaused();

  return (
    <section className="hero">
      <h1><span>Cut</span> <span>to</span> <em>release.<svg viewBox="0 0 363 32" preserveAspectRatio="none" aria-hidden="true"><path d="M5 25 Q160 -4 355 16 Q224 9 81 27" fill="none" stroke="currentColor" strokeWidth="5.5" strokeLinecap="round" strokeLinejoin="round" pathLength="1" /></svg></em></h1>
      <p>Write a title, description and tags for your finished film or track. Review the copy, then export the release kit.</p>
      <div className="actions">
        <Link className="btn blue" href="/studio/new">Open Studio <ArrowUpRight size={19} /></Link>
        {reel.video ? (
          <button type="button" className="btn light" ref={reelTrigger} onClick={() => show(true)}>
            <Play size={15} fill="currentColor" />Watch release reel
          </button>
        ) : <Link href="#canvas" className="btn light">See the workflow <ArrowUpRight size={15} /></Link>}
      </div>
      <div className="strip" ref={strip} role="region" aria-label="Release studies" aria-roledescription="carousel"
        onKeyDown={event => {
          if (event.target instanceof HTMLInputElement) return;
          if (event.key === "ArrowRight" || event.key === "ArrowLeft") {
            event.preventDefault();
            step(event.key === "ArrowRight" ? 1 : -1);
          }
        }}
        onTouchStart={event => { start.current = event.touches[0]?.clientX ?? 0; }}
        onTouchEnd={event => {
          if (event.target instanceof HTMLInputElement) return;
          const dx = (event.changedTouches[0]?.clientX ?? start.current) - start.current;
          if (Math.abs(dx) > 60) step(dx > 0 ? -1 : 1);
        }}>
        {films.map((film, i) => {
          const slot = offset(i, current);
          return (
            <motion.div className="slide" key={film.id} data-slot={slot} style={{ y: slot && !paused ? rise : 0 }}>
              {slot === 0 ? <Player id={film.id} hold={showReel} /> : (
                <button type="button" aria-label={"Show " + film.name} className={"film-poster " + film.id}
                  data-unavailable={!film.poster || undefined} onClick={() => set(i)}>
                  <span className="poster-art" style={film.poster ? { backgroundImage: "url(" + film.poster + ")" } : undefined} />
                  <span className="film-title">{film.name}</span>
                  {film.video && <span className="hover-play-icon"><Play size={16} fill="currentColor" /></span>}
                </button>
              )}
            </motion.div>
          );
        })}
      </div>
      <div className="paging">
        <button type="button" aria-label="Previous study" onClick={() => step(-1)}><ArrowLeft size={19} /></button>
        {films.map((film, i) => {
          const n = wrapIndex(i - 2, films.length);
          return <button type="button" key={film.id} aria-label={"Select " + (films[n]?.name ?? "study")}
            aria-pressed={n === current} onClick={() => set(n)}><span /></button>;
        })}
        <button type="button" aria-label="Next study" onClick={() => step(1)}><ArrowRight size={19} /></button>
      </div>
      {showReel && reel.video && <Screen id="reel" triggerRef={reelTrigger} close={() => show(false)} />}
    </section>
  );
}
