"use client";

import Image from "next/image";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { Check, Pause, Play, RotateCcw } from "./icons";
import { useMotion, useVisible } from "./MotionProvider";
import { advance, cues, example, initialBoard, stages, takeOver, titles, type Preview, type Stage } from "./studio/walkthrough";
import styles from "./studio/studio.module.css";

export function StudioBoard() {
  const [board, setBoard] = useState(initialBoard);
  const root = useRef<HTMLElement>(null);
  const workspace = useRef<HTMLDivElement>(null);
  const pointer = useRef<HTMLSpanElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const focusStep = useRef(false);
  const { paused, reduced } = useMotion();
  const visible = useVisible(root, 0.2);
  const { copy, cue, dirty } = board;
  const { stage, title } = copy;
  const playing = cue !== null;
  const active = playing && visible && !paused;
  const action = cue === null ? null : cues[cue];
  const spot = action?.spot;

  useEffect(() => {
    if (!active || !action) return;
    const timer = setTimeout(() => setBoard(current => current.cue === cue ? advance(current) : current), action.delay);
    return () => clearTimeout(timer);
  }, [active, action, cue]);

  useLayoutEffect(() => {
    if (!focusStep.current) return;
    focusStep.current = false;
    heading.current?.focus();
  }, [stage]);

  useLayoutEffect(() => {
    const area = workspace.current;
    const cursor = pointer.current;
    const target = area?.querySelector<HTMLElement>('[data-spot="' + spot + '"]');
    if (!active || !area || !target || !cursor) return;
    function position() {
      if (!area || !target || !cursor) return;
      const box = area.getBoundingClientRect();
      const item = target.getBoundingClientRect();
      const x = item.left - box.left + item.width * (spot === "topic" ? .22 : .55);
      const y = item.top - box.top + item.height * .52;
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
    setBoard(current => takeOver(current));
  }

  function change(patch: Partial<Preview>) {
    setBoard(current => takeOver(current, patch));
  }

  function go(stage: Stage) {
    focusStep.current = true;
    change({ stage });
  }

  function reset() {
    focusStep.current = true;
    setBoard(initialBoard);
    if (stage === "Brief") {
      focusStep.current = false;
      heading.current?.focus();
    }
  }

  function play() {
    if (playing) return stop();
    setBoard({ copy: { ...example, topic: "" }, dirty: false, cue: 0 });
  }

  const art = (
    <Image src="/landing/proof/blue-hour.webp" alt="A woman on the pier watches the last ferry leave at dusk"
      width={960} height={540} unoptimized draggable={false} />
  );

  return (
    <section ref={root} aria-label="Guest Studio preview" className={styles.studio}>
      <header className={styles.header}>
        <p className={styles.identity}>
          <Image src="/landing-tempo/aftercut-icon.svg" alt="" width={24} height={24} />Studio preview
        </p>
        <h3 ref={heading} tabIndex={-1} className={styles.current} aria-current="step" aria-live="polite">
          Step {stages.indexOf(stage) + 1} of {stages.length} · {stage}
        </h3>
        <div className={styles.controls}>
          {(!reduced || playing) && !dirty && (
            <button type="button" onClick={play} disabled={paused && !playing}>
              {playing ? <Pause size={15} /> : <Play size={15} />}
              {playing ? "Stop walkthrough" : "Play walkthrough"}
            </button>
          )}
          <button type="button" onClick={reset}><RotateCcw size={15} />Reset</button>
        </div>
      </header>
      <div ref={workspace} className={styles.workspace}
        onFocusCapture={stop} onPointerDownCapture={stop} onKeyDownCapture={stop}>
        <div className={styles.reference}>
          {stage === "Brief" ? (
            <button type="button" className={styles.drop} aria-pressed={copy.reference}
              aria-label={copy.reference ? "Remove sample reference" : "Add sample reference"}
              data-added={copy.reference} data-dragging={active && spot === "drop" && !copy.reference}
              onClick={() => change({ reference: !copy.reference })}>
              <span className={styles.tray}>
                <span className={styles.print} aria-hidden={!copy.reference}>{art}</span>
                <span className={styles.pickup} data-spot="pickup" />
                <span className={styles.landing} data-spot="drop" />
              </span>
              <span className={styles.artAction}>
                {copy.reference ? "Remove sample reference" : "Add sample reference"}
              </span>
            </button>
          ) : copy.reference ? (
            <figure className={styles.attached}>{art}<figcaption>Blue Hour · Reference still</figcaption></figure>
          ) : null}
          {stage === "Brief" ? <p>Optional still from the sample film, Blue Hour</p> : (
            <div className={styles.context}>
              <p>{copy.format} brief</p>
              <blockquote>{copy.topic || "No topic entered"}</blockquote>
            </div>
          )}
        </div>
        <div className={styles.editor}>
          {stage === "Brief" && <>
            <label>Release topic
              <textarea data-spot="topic" autoComplete="off" maxLength={240} rows={3} value={copy.topic}
                placeholder="What’s your song or film about?" onChange={e => change({ topic: e.target.value })} />
            </label>
            <div className={styles.options}>
              <label>Release type
                <select value={copy.format} onChange={e => change({ format: e.target.value })}>
                  <option>Short film</option><option>Song</option>
                </select>
              </label>
              <label>Preview model
                <select value={copy.model} onChange={e => change({ model: e.target.value })}>
                  {["GPT-OSS", "Gemini", "Claude", "GPT-6.3 Astra"].map(name => <option key={name}>{name}</option>)}
                </select>
              </label>
            </div>
            <p className={styles.hint}>Try the prepared Blue Hour titles. This preview doesn’t call AI or save your edits.</p>
            <div className={styles.actions}>
              <button type="button" data-spot="next" className="btn" onClick={() => go("Titles")}>See sample titles</button>
            </div>
          </>}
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
              <button type="button" data-spot="next" className="btn" onClick={() => go("Edit")}>Edit copy</button>
            </div>
          </>}
          {stage === "Edit" && <>
            <label>Release title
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
                disabled={!title.trim() || !copy.description.trim()}>Review copy</button>
            </div>
            {(!title.trim() || !copy.description.trim()) && <p role="status">Add a title and description to review your copy.</p>}
          </>}
          {stage === "Review" && <>
            <div className={styles.review}>
              <p className={styles.ready}><Check size={18} />Ready for review</p>
              <h4>{title}</h4>
              <p>{copy.description}</p>
              {copy.hashtag && <p>{copy.hashtag}</p>}
              {copy.tags && <p className={styles.hint}>YouTube tags · {copy.tags}</p>}
            </div>
            <p className={styles.hint}>In Studio, approve this version before you copy or download it. Your preview stays here.</p>
            <div className={styles.actions}>
              <button type="button" onClick={() => go("Edit")}>Return to editing</button>
              <a className="btn light" href="#release-kit">See what’s in the export</a>
            </div>
          </>}
        </div>
        {active && <span ref={pointer} className={styles.cursor} data-click={action?.click} aria-hidden="true">
          <svg width="28" height="32" viewBox="0 0 28 32">
            <path d="M2 2v25l6.8-6 4.4 9.3 5.5-2.7-4.4-9.2H24Z" fill="currentColor" stroke="white" strokeWidth="2" strokeLinejoin="round" />
          </svg>
        </span>}
      </div>
    </section>
  );
}
