"use client";

import Image from "next/image";
import { useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore } from "react";
import { usePaused } from "./MotionProvider";
import styles from "./studio/studio.module.css";

type Step = "Brief" | "Edit" | "Review";
const guidedTopic = "Blue Hour, a short film set at dusk";
const next: Record<Step, Step | null> = { Brief: "Edit", Edit: "Review", Review: null };
const sampleTitle = "Blue Hour";
const alternatives = [sampleTitle, "Blue Hour: A short film", "The City at Last Light"] as const;
const sampleDescription = "A short film about a city winding down, seen through the last light of the day.";
const motionQuery = "(prefers-reduced-motion: reduce)";
const getMotion = () => window.matchMedia(motionQuery).matches;
const hasObserver = () => typeof IntersectionObserver !== "undefined";
const subscribeStatic = () => () => undefined;
function subscribe(listener: () => void) {
  const query = window.matchMedia(motionQuery);
  query.addEventListener("change", listener);
  return () => query.removeEventListener("change", listener);
}

export function StudioBoard({ referenceArt }: { referenceArt?: { src: string; alt: string } }) {
  const root = useRef<HTMLElement>(null);
  const paused = usePaused();
  const canObserve = useSyncExternalStore(subscribeStatic, hasObserver, () => false);
  const reduced = useSyncExternalStore(subscribe, getMotion, () => true);
  const [referenceAdded, setReferenceAdded] = useState(false);
  const [visible, setVisible] = useState(false);
  const [tour, setTour] = useState(false);
  const [frame, setFrame] = useState(0);
  const [step, setStep] = useState<Step>("Brief");
  const focusStep = useRef(false);
  const stepHeading = useRef<HTMLHeadingElement>(null);
  const [topic, setTopic] = useState(sampleTitle);
  const [format, setFormat] = useState("Short film");
  const [hashtag, setHashtag] = useState("#BlueHour");
  const [title, setTitle] = useState(sampleTitle);
  const [description, setDescription] = useState(sampleDescription);
  const [model, setModel] = useState("gpt-oss");
  const active = tour && visible && !paused && !reduced;

  useEffect(() => {
    const node = root.current;
    if (!node || typeof IntersectionObserver === "undefined") return;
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
      if (frame < 14) { setFrame(frame + 1); return; }
      const following = next[step];
      if (following) { setStep(following); setFrame(0); }
      else setTour(false);
    }, 200);
    return () => window.clearTimeout(timer);
  }, [active, frame, step]);

  useLayoutEffect(() => {
    if (!focusStep.current) return;
    focusStep.current = false;
    stepHeading.current?.focus();
  }, [step]);

  function choose(value: Step) {
    setTour(false);
    if (step !== value) focusStep.current = true;
    setStep(value);
  }

  return (
    <section ref={root} aria-label="Guest Studio preview, fictional release, no draft is saved" className={styles.studio}>
      <div className={styles.header}>
        <p className={styles.status}>Fictional example. Studio preview · No model calls</p>
        {canObserve && !reduced && <button type="button" disabled={paused} onClick={() => {
          if (tour) setTour(false);
          else { setStep("Brief"); setFrame(0); setTour(true); }
        }}>{tour ? "Stop walkthrough" : "Play walkthrough"}</button>}
      </div>
      <div onFocusCapture={() => setTour(false)} onPointerDownCapture={() => setTour(false)}>
        <h3 ref={stepHeading} tabIndex={-1} className={styles.current} aria-current="step">Step {step === "Brief" ? 1 : step === "Edit" ? 2 : 3} of 3 · {step}</h3>
        <div className={styles.workspace}>
          {step === "Brief" && <div className={styles.brief}>
            <div className={styles.fields}>
              <label>Release topic<input value={tour ? guidedTopic.slice(0, Math.max(0, frame - 5) * 4) : topic} maxLength={120} onChange={(event) => setTopic(event.currentTarget.value)} /></label>
              <label>Release type<select value={format} onChange={(event) => setFormat(event.currentTarget.value)}><option>Short film</option><option>Song</option></select></label>
              <label>Preview model
                <select value={model} onChange={(event) => setModel(event.currentTarget.value)}>
                  <option value="gpt-oss">GPT-OSS</option>
                  <option value="gemini">Gemini</option>
                  <option value="claude">Claude</option>
                  <option value="astra">GPT-6.3 Astra</option>
                </select>
              </label>
              <p className={styles.status}>Example names only. The next step opens the same fictional Blue Hour copy. It is not based on your topic or model choice.</p>
              <div className={styles.actions}><button type="button" onClick={() => choose("Edit")}>Edit prepared copy</button>{active && frame >= 8 && <span className={styles.pointer} aria-hidden="true">↖</span>}</div>
            </div>
            {referenceArt && <div className={styles.reference}>
              <button type="button" className={styles.referenceButton} onClick={() => setReferenceAdded((added) => !added)}>{referenceAdded ? "Remove sample reference" : "Add sample reference"}</button>
              {active && frame < 5 && <span className={styles.referenceCursor} aria-hidden="true"><svg viewBox="0 0 20 20" width="20" height="20"><path d="M4 2v14l4-4 3 6 3-1-3-6h6z" fill="currentColor" stroke="#fff" strokeWidth="1.5" /></svg></span>}
              {(referenceAdded || (tour && frame >= 4)) && <figure className={styles.art}><Image src={referenceArt.src} alt={referenceArt.alt} width={640} height={400} unoptimized /><figcaption className={styles.status}>Prepared reference image</figcaption></figure>}
            </div>}
          </div>}
          {step === "Edit" && <div className={styles.fields}>
            <label>Prepared title choices<select value={alternatives.find((option) => option === title) ?? ""} onChange={(event) => { if (event.currentTarget.value) setTitle(event.currentTarget.value); }}><option value="">Custom title</option>{alternatives.map((option) => <option key={option}>{option}</option>)}</select></label>
            <label>Release title<input value={title} maxLength={120} onChange={(event) => setTitle(event.currentTarget.value)} /></label>
            <label>Release description<textarea value={description} maxLength={1000} onChange={(event) => setDescription(event.currentTarget.value)} /></label>
            <label>Hashtag<input value={hashtag} maxLength={80} onChange={(event) => setHashtag(event.currentTarget.value)} /></label>
            <p className={styles.status}>Review shows your edits to the prepared example. It does not run a model.</p>
            <div className={styles.actions}><button type="button" onClick={() => choose("Brief")}>Back to brief</button><button type="button" onClick={() => choose("Review")}>Review copy</button>{active && frame >= 8 && <span className={styles.pointer} aria-hidden="true">↖</span>}</div>
          </div>}
          {step === "Review" && <div className={styles.review}>
            <p className={styles.status}>Review your wording before approving and exporting it in Studio.</p>
            <p><strong>{title || "No title entered"}</strong></p>
            <p>{description || "No description entered"}</p>
            {hashtag && <p>{hashtag}</p>}
            <div className={styles.actions}><button type="button" onClick={() => choose("Edit")}>Return to editing</button>{active && frame >= 8 && <span className={styles.pointer} aria-hidden="true">↖</span>}</div>
          </div>}
        </div>
      </div>
    </section>
  );
}
