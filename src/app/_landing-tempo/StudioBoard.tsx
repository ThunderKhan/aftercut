"use client";

import Image from "next/image";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { ArrowRight, ChevronDown, Clapperboard, Music, Pause, Play, Plus, RotateCcw, Still, X } from "./icons";
import { useMotion, useVisible } from "./MotionProvider";
import { advance, cues, initialBoard, manualBoard, stages, takeOver, titles, type Board, type Preview, type Stage } from "./studio/walkthrough";
import styles from "./studio/studio.module.css";

function Reference({ copy, dragging, toggle }: { copy: Preview; dragging: boolean; toggle: () => void }) {
  const reviewing = copy.stage === "Review";
  const art = (
    <Image src="/landing/proof/blue-hour.webp" alt="A woman on the pier watches the last ferry leave at dusk"
      width={960} height={540} unoptimized draggable={false} />
  );

  if (copy.stage !== "Brief") return (
    <figure className={styles.monitor}>
      {copy.reference && <div className={styles.screen}>{art}</div>}
      <figcaption>
        <p className={styles.caption}>{reviewing ? copy.format + " brief" : "Selected title"}</p>
        {reviewing
          ? <blockquote dir="auto">{copy.topic || "No topic entered"}</blockquote>
          : <p className={styles.liveTitle} dir="auto">{copy.title || "Untitled"}</p>}
      </figcaption>
    </figure>
  );

  return (
    <button type="button" className={styles.drop} data-added={copy.reference} data-dragging={dragging}
      aria-label={copy.reference ? "Remove sample reference" : "Add sample reference"}
      onClick={toggle}>
      <span className={styles.tray}>
        <span className={styles.print}>{art}</span>
        <span className={styles.pickup} data-spot="pickup" />
        <span className={styles.landing} data-spot="drop" />
      </span>
      <span className={styles.file}>
        <span className={styles.fileName}><Still size={16} />blue-hour.webp</span>
        <span>960 × 540</span>
      </span>
      <span className={styles.strip}>
        <span>Reference still{!copy.reference && <span className={styles.optional}> (optional)</span>}</span>
        <span className={styles.artAction}>
          {copy.reference ? <><X size={16} />Remove</> : <><Plus size={16} />Add sample</>}
        </span>
      </span>
    </button>
  );
}

function Brief({ copy, change, next }: {
  copy: Preview;
  change: (patch: Partial<Preview>) => void;
  next: () => void;
}) {
  return <>
    <h4>Write a brief</h4>
    <label className={styles.topic}>
      <span className={styles.labelRow}>Release topic
        <span aria-hidden="true" className={styles.count}>{copy.topic.length} / 240</span>
      </span>
      <textarea data-spot="topic" autoComplete="off" maxLength={240} rows={4} value={copy.topic}
        placeholder="What’s your song or film about?" onChange={e => change({ topic: e.target.value })} />
    </label>
    <div className={styles.options}>
      <fieldset>
        <legend>Release type</legend>
        <div className={styles.formats}>
          {["Short film", "Song"].map(format => (
            <label key={format}>
              <input className="sr-only" type="radio" name="preview-format" value={format}
                checked={format === copy.format} onChange={() => change({ format })} />
              {format === "Short film" ? <Clapperboard size={16} /> : <Music size={16} />}
              {format}
            </label>
          ))}
        </div>
      </fieldset>
      <label>Preview model
        <span className={styles.picker}>
          <select value={copy.model} onChange={e => change({ model: e.target.value })}>
            {["GPT-OSS", "Gemini", "Claude", "GPT-6.3 Astra"].map(name => <option key={name}>{name}</option>)}
          </select>
          <ChevronDown size={16} />
        </span>
      </label>
    </div>
    <div className={styles.actions}>
      <p className={styles.hint}>These titles were prepared for Blue Hour. This preview doesn’t save your draft or send it to a model.</p>
      <button type="button" data-spot="next" className="btn" onClick={next}>See sample titles<ArrowRight size={16} /></button>
    </div>
  </>;
}

export function StudioBoard() {
  const [board, setBoard] = useState<Board | null>(null);
  const [held, setHeld] = useState(false);
  const [pauseFocused, setPauseFocused] = useState(false);
  const [hasEditedText, setHasEditedText] = useState(false);
  const root = useRef<HTMLElement>(null);
  const workspace = useRef<HTMLDivElement>(null);
  const pointer = useRef<HTMLSpanElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const resetControl = useRef<HTMLButtonElement>(null);
  const focusStep = useRef(false);
  const { paused } = useMotion();
  const visible = useVisible(root, 0.42);
  // Motion preferences choose the initial state only. Once started, an
  // interrupted walkthrough keeps its exact fields until an explicit reset.
  const start = paused ? manualBoard : initialBoard;
  const { copy, cue } = board ?? start;
  const { stage, title } = copy;
  const step = stages.indexOf(stage) + 1;
  const automatic = cue !== null && !paused;
  const active = automatic && visible && !held;
  const action = cue === null ? null : cues[cue];
  const spot = action?.spot;
  const typing = Boolean(action?.patch?.topic || (spot === "title" && action?.patch?.title));

  useEffect(() => {
    if (!active || !action) return;
    // Recheck the cue inside the updater. Focus or an edit can cancel a
    // scheduled tick even after it has entered the browser's task queue.
    const timer = setTimeout(() => {
      if (document.hidden) return;
      setBoard(current => {
        const snapshot = current ?? initialBoard;
        return snapshot.cue === cue ? advance(snapshot) : snapshot;
      });
    }, action.delay);
    return () => clearTimeout(timer);
  }, [active, action, cue]);

  useLayoutEffect(() => {
    if (!automatic && pauseFocused) {
      // Hand off focus before removing a no-longer-relevant pause control.
      resetControl.current?.focus({ preventScroll: true });
    }
  }, [automatic, pauseFocused]);

  useLayoutEffect(() => {
    if (!focusStep.current) return;
    focusStep.current = false;
    heading.current?.focus();
  }, [stage]);

  useLayoutEffect(() => {
    const area = workspace.current;
    const cursor = pointer.current;
    if (!active || !area || !spot || !cursor) return;
    const target = area.querySelector<HTMLElement>('[data-spot="' + spot + '"]');
    if (!target) return;
    function position() {
      if (!area || !target || !cursor) return;
      const box = area.getBoundingClientRect();
      const item = target.getBoundingClientRect();
      const x = item.left - box.left + (spot === "topic" || spot === "choice" ? 24 : item.width * .55);
      const y = item.top - box.top + (spot === "topic" ? 28 : item.height * .54);
      cursor.style.transform = "translate3d(" + x + "px," + y + "px,0)";
    }
    position();
    if (typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(position);
    observer.observe(area);
    observer.observe(target);
    return () => observer.disconnect();
  }, [active, spot, stage]);

  function stop() {
    setBoard(current => takeOver(current ?? start));
  }

  function change(patch: Partial<Preview>) {
    if (patch.topic !== undefined || patch.title !== undefined || patch.description !== undefined ||
        patch.hashtag !== undefined || patch.tags !== undefined) setHasEditedText(true);
    setBoard(current => takeOver(current ?? start, patch));
  }

  function go(stage: Stage) {
    focusStep.current = true;
    change({ stage });
  }

  function reset() {
    setHasEditedText(false);
    setHeld(false);
    setBoard(null);
    focusStep.current = stage !== "Brief";
    if (!focusStep.current) heading.current?.focus();
  }

  return (
    <section ref={root} aria-label="Guest Studio preview" className={styles.studio}
      data-private-preview={hasEditedText || undefined}>
      <header className={styles.header}>
        <p className={styles.identity}>
          <Image src="/landing-tempo/aftercut-icon.svg" alt="" width={24} height={24} />Studio preview
          <span className={styles.project}>Blue Hour</span>
        </p>
        <h3 ref={heading} tabIndex={-1} className={styles.current} aria-current="step" aria-live="polite" aria-atomic="true">
          Step {step} of {stages.length} · {stage}
        </h3>
        <div className={styles.controls}>
          {(automatic || pauseFocused) && (
            <button type="button" onClick={() => setHeld(value => !value)}
              onFocus={() => setPauseFocused(true)} onBlur={() => setPauseFocused(false)}
              aria-label={held ? "Resume walkthrough" : "Pause walkthrough"} title={held ? "Resume walkthrough" : "Pause walkthrough"}>
              {held ? <Play size={16} /> : <Pause size={16} />}
            </button>
          )}
          <button type="button" ref={resetControl} onClick={reset}><RotateCcw size={16} />Reset</button>
        </div>
      </header>
      <div ref={workspace} className={styles.workspace} data-stage={stage}
        onFocusCapture={stop} onKeyDownCapture={stop} onClickCapture={stop}
        onPointerDownCapture={event => {
          // A touch may be a scroll through the preview. A tap still takes
          // over on focus or click, before any control updates its value.
          if (event.pointerType !== "touch") stop();
        }}>
        <div className={styles.reference}>
          <Reference copy={copy} dragging={spot === "drop" && !copy.reference}
            toggle={() => change({ reference: !copy.reference })} />
        </div>
        <div className={styles.editor} data-spotlight={active ? spot : undefined}>
          {stage === "Brief" && <Brief copy={copy} change={change} next={() => go("Titles")} />}
          {stage === "Titles" && <>
            <fieldset className={styles.choices}>
              <legend>Choose a title for Blue Hour</legend>
              {titles.map((option, index) => (
                <label key={option} data-spot={index === 1 ? "choice" : undefined}>
                  <input type="radio" name="sample-title" checked={option === title}
                    onChange={() => change({ title: option })} />
                  {option}
                </label>
              ))}
            </fieldset>
            {!titles.some(option => option === title) && <p className={styles.hint}>Your edited title stays selected until you choose another.</p>}
            <div className={styles.actions}>
              <button type="button" onClick={() => go("Brief")}>Back to brief</button>
              <button type="button" data-spot="next" className="btn" onClick={() => go("Edit")}>Edit copy<ArrowRight size={16} /></button>
            </div>
          </>}
          {stage === "Edit" && <>
            <label>
              <span className={styles.labelRow}>Release title
                <span aria-hidden="true" className={styles.count}>{title.length} / 100</span>
              </span>
              <input data-spot="title" autoComplete="off" maxLength={100} value={title} onChange={e => change({ title: e.target.value })} />
            </label>
            <label>Release description
              <textarea maxLength={1000} rows={4} value={copy.description} onChange={e => change({ description: e.target.value })} />
            </label>
            <div className={styles.options}>
              <label>Hashtag
                <input autoComplete="off" maxLength={80} value={copy.hashtag} onChange={e => change({ hashtag: e.target.value })} />
              </label>
              <label>YouTube tags
                <input autoComplete="off" maxLength={500} value={copy.tags} onChange={e => change({ tags: e.target.value })} />
              </label>
            </div>
            <div className={styles.actions}>
              <button type="button" onClick={() => go("Titles")}>Back to titles</button>
              <button type="button" data-spot="next" className="btn" onClick={() => go("Review")}
                disabled={!title.trim() || !copy.description.trim()}>Review copy<ArrowRight size={16} /></button>
            </div>
            <p role="status" className={styles.warning}>{(!title.trim() || !copy.description.trim()) && "Add a title and description to review your copy."}</p>
          </>}
          {stage === "Review" && <>
            <div className={styles.review}>
              <h4 dir="auto">{title}</h4>
              <p dir="auto">{copy.description}</p>
              {copy.hashtag && <p dir="auto">{copy.hashtag}</p>}
              {copy.tags && <p className={styles.hint}>YouTube tags · <bdi>{copy.tags}</bdi></p>}
            </div>
            <p className={styles.hint}>In Studio, approve your own draft before copying or downloading it. This sample won’t carry over.</p>
            <div className={styles.actions}>
              <button type="button" onClick={() => go("Edit")}>Return to editing</button>
              <a className="btn" href="#release-kit">See what’s in the export</a>
            </div>
          </>}
        </div>
        {active && spot && <span ref={pointer} className={styles.cursor} data-click={action?.click}
          data-typing={typing} aria-hidden="true">
          <svg width="26" height="30" viewBox="0 0 28 32">
            <path d="M2 2v25l6.8-6 4.4 9.3 5.5-2.7-4.4-9.2H24Z" fill="currentColor" stroke="white" strokeWidth="2" strokeLinejoin="round" />
          </svg>
        </span>}
      </div>
    </section>
  );
}
