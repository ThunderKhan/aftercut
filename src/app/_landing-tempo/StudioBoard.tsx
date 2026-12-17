"use client";

import Image from "next/image";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { usePaused } from "./MotionProvider";
import styles from "./studio/studio.module.css";

const steps = ["Brief", "Edit", "Review"] as const;
type Step = (typeof steps)[number];
const next: Record<Step, Step | null> = { Brief: "Edit", Edit: "Review", Review: null };
const sampleTitle = "Blue Hour";
const alternatives = [sampleTitle, "Blue Hour: A short film", "The City at Last Light"] as const;
const sampleDescription = "A short film about a city winding down, seen through the last light of the day.";
const motionQuery = "(prefers-reduced-motion: reduce)";
const getMotion = () => window.matchMedia(motionQuery).matches;
function subscribe(listener: () => void) {
  const query = window.matchMedia(motionQuery);
  query.addEventListener("change", listener);
  return () => query.removeEventListener("change", listener);
}

export function StudioBoard({ referenceArt }: { referenceArt?: { src: string; alt: string } }) {
  const root = useRef<HTMLElement>(null);
  const paused = usePaused();
  const reduced = useSyncExternalStore(subscribe, getMotion, () => true);
  const [visible, setVisible] = useState(false);
  const [tour, setTour] = useState(false);
  const [step, setStep] = useState<Step>("Brief");
  const tabs = useRef<HTMLElement>(null);
  const [topic, setTopic] = useState(sampleTitle);
  const [format, setFormat] = useState("Short film");
  const [hashtag, setHashtag] = useState("#BlueHour");
  const [title, setTitle] = useState(sampleTitle);
  const [description, setDescription] = useState(sampleDescription);
  const [model, setModel] = useState("sample-quick");
  const active = tour && visible && !paused && !reduced;

  useEffect(() => {
    const node = root.current;
    if (!node) return;
    let inView = false;
    const sync = () => setVisible(inView && !document.hidden);
    const observer = new IntersectionObserver(([entry]) => {
      inView = Boolean(entry?.isIntersecting);
      sync();
    });
    observer.observe(node);
    document.addEventListener("visibilitychange", sync);
    return () => { observer.disconnect(); document.removeEventListener("visibilitychange", sync); };
  }, []);

  useEffect(() => {
    if (!active) return;
    const timer = window.setTimeout(() => {
      const following = next[step];
      if (following) setStep(following);
      else setTour(false);
    }, 3000);
    return () => window.clearTimeout(timer);
  }, [active, step]);

  function choose(value: Step) {
    setTour(false);
    setStep(value);
    tabs.current?.querySelector<HTMLButtonElement>(`button[data-step="${value}"]`)?.focus();
  }

  return (
    <section ref={root} aria-label="Guest Studio preview, fictional release, no draft is saved" className={styles.studio}>
      <div className={styles.header}>
        <p className={styles.status}>Fictional example. No model is called. Nothing is saved.</p>
        {!reduced && <button type="button" disabled={paused} onClick={() => {
          if (tour) setTour(false);
          else { setStep("Brief"); setTour(true); }
        }}>{tour ? "Stop walkthrough" : "Play walkthrough"}</button>}
      </div>
      <div onFocusCapture={() => setTour(false)} onPointerDownCapture={() => setTour(false)}>
        <nav ref={tabs} aria-label="Preview steps" className={styles.steps}>
          {steps.map((value) => <button type="button" key={value} data-step={value} aria-current={step === value ? "step" : undefined} onClick={() => choose(value)}>
            {active && step === value && <span className={styles.pointer} aria-hidden="true">↳ </span>}
            {value}
          </button>)}
        </nav>
        <div className={styles.workspace}>
          {step === "Brief" && <div className={styles.brief}>
            <div className={styles.fields}>
              <label>Release topic<input value={topic} maxLength={120} onChange={(event) => setTopic(event.currentTarget.value)} /></label>
              <label>Release type<select value={format} onChange={(event) => setFormat(event.currentTarget.value)}><option>Short film</option><option>Song</option></select></label>
              <label>Preview model
                <select value={model} onChange={(event) => setModel(event.currentTarget.value)}>
                  <option value="sample-quick">Example model · Quick</option>
                  <option value="sample-deep">Example model · Detailed</option>
                </select>
              </label>
              <p className={styles.status}>The next step opens the same fictional Blue Hour copy. It is not based on your topic or model choice.</p>
              <div className={styles.actions}><button type="button" onClick={() => choose("Edit")}>Edit prepared copy</button></div>
            </div>
            {referenceArt && <figure className={styles.art}><Image src={referenceArt.src} alt={referenceArt.alt} width={640} height={400} unoptimized /></figure>}
          </div>}
          {step === "Edit" && <div className={styles.fields}>
            <label>Prepared title choices<select value={alternatives.find((option) => option === title) ?? ""} onChange={(event) => { if (event.currentTarget.value) setTitle(event.currentTarget.value); }}><option value="">Custom title</option>{alternatives.map((option) => <option key={option}>{option}</option>)}</select></label>
            <label>Release title<input value={title} maxLength={120} onChange={(event) => setTitle(event.currentTarget.value)} /></label>
            <label>Release description<textarea value={description} maxLength={1000} onChange={(event) => setDescription(event.currentTarget.value)} /></label>
            <label>Hashtag<input value={hashtag} maxLength={80} onChange={(event) => setHashtag(event.currentTarget.value)} /></label>
            <p className={styles.status}>Review shows your edits to the prepared example. It does not run a model.</p>
            <div className={styles.actions}><button type="button" onClick={() => choose("Review")}>Review copy</button></div>
          </div>}
          {step === "Review" && <div className={styles.review}>
            <p className={styles.status}>Review your wording before approving and exporting it in Studio.</p>
            <p><strong>{title || "No title entered"}</strong></p>
            <p>{description || "No description entered"}</p>
            {hashtag && <p>{hashtag}</p>}
            <div className={styles.actions}><button type="button" onClick={() => choose("Edit")}>Return to editing</button></div>
          </div>}
        </div>
      </div>
    </section>
  );
}
