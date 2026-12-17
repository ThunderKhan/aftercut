"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { downloadApprovedRelease, ReleaseDownloads } from "@/browser/release-downloads";
import { approvedPublicKit, editorialProjection, serializePublicKit, type EditorialDraft } from "@/services/editorial-kit";
import type { ReleaseDownloadFormat } from "@/services/release-export";
import { demoSamples } from "../demo/samples";
import { films } from "./films";
import { ArrowLeft, ArrowRight, Check, Clapperboard, Pause, Play, RotateCcw } from "./icons";
import { usePaused } from "./MotionProvider";
import styles from "./release-tour.module.css";

const film = demoSamples.film;
const [cinematic, emotional, curiosity, discovery, minimalist] = film.strategies;
const strategyIds = ["cinematic", "emotional", "curiosity", "discovery", "minimalist"] as const;
const sampleTitles = { cinematic: cinematic.title, emotional: emotional.title, curiosity: curiosity.title, discovery: discovery.title, minimalist: minimalist.title };
const durations = [3400, 3700, 3000, 4800, 5000] as const;
const begins = [0, 3400, 7100, 10100, 14900] as const;
const total = durations.reduce((sum, value) => sum + value, 0);
const steps = ["Brief", "Titles", "Edit", "Review"] as const;
const initialDescription = "A courier boards the final ferry with one delivery left.";
const revisionDescription = film.descriptions[0];
const clamp = (n: number) => Math.min(1, Math.max(0, n));
const ease = (n: number) => 1 - (1 - clamp(n)) ** 3;

export function ReleaseTour() {
  const root = useRef<HTMLDivElement>(null);
  const elapsedRef = useRef(0);
  const [elapsed, setElapsed] = useState(0);
  const [tour, setTour] = useState(true);
  const [playing, setPlaying] = useState(true);
  const [visible, setVisible] = useState(false);
  const [manualStage, setManualStage] = useState(0);
  const [selection, setSelection] = useState(0);
  const brief: string = film.topic;
  const [description, setDescription] = useState<string>(initialDescription);
  const [approval, setApproval] = useState<EditorialDraft | null>(null);
  const [status, setStatus] = useState("");
  const [reference, chooseReference] = useState(0);
  const paused = usePaused();
  const stage = tour
    ? elapsed < begins[1] ? 0 : elapsed < begins[2] ? 1 : elapsed < begins[3] ? 2 : elapsed < begins[4] ? 3 : 4
    : manualStage;
  const t = elapsed - (begins[stage] ?? total);
  const step = stage === 0 ? 0 : stage < 3 ? 1 : stage === 3 ? 2 : 3;
  const current = tour ? (stage > 2 || (stage === 2 && t >= 1400) ? 1 : 0) : selection;
  const title = film.strategies[current]?.title ?? film.selectedTitle;
  const edited = !tour ? description : stage < 3 ? initialDescription : stage > 3 ? revisionDescription
    : initialDescription + revisionDescription.slice(initialDescription.length, initialDescription.length + Math.max(0, Math.floor((t - 850) / 35)));
  const sampleApprovalAnimation = tour && stage === 4 && t >= 900;
  const selectedTitle = strategyIds[current] ?? "cinematic";
  const isApproved = !!approval && approval.selectedTitle === selectedTitle && approval.description === edited && !tour;

  useEffect(() => {
    const element = root.current;
    if (!element) return;
    let inFrame = false;
    const sync = () => setVisible(inFrame && !document.hidden);
    const observer = new IntersectionObserver(([entry]) => {
      inFrame = !!entry && entry.isIntersecting && entry.intersectionRatio >= .12;
      sync();
    }, { threshold: .12 });
    observer.observe(element);
    document.addEventListener("visibilitychange", sync);
    return () => {
      observer.disconnect();
      document.removeEventListener("visibilitychange", sync);
    };
  }, []);

  useEffect(() => {
    if (!playing || paused || !visible || (!tour && manualStage !== 1)) return;
    let prev = performance.now();
    let id: number;
    const tick = (now: number) => {
      const delta = now - prev;
      if (delta >= 1000 / 30 && !document.hidden) {
        const next = elapsedRef.current + delta;
        elapsedRef.current = tour ? next % total : Math.min(next, begins[2]);
        setElapsed(elapsedRef.current);
        prev = now;
        if (!tour && next >= begins[2]) {
          setManualStage(2);
          setPlaying(false);
          return;
        }
      }
      id = requestAnimationFrame(tick);
    };
    id = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(id);
  }, [manualStage, paused, playing, tour, visible]);

  function takeOver(next = stage) {
    if (tour) {
      setTour(false);
      setSelection(current);
      setDescription(edited);
      setApproval(null);
    }
    setManualStage(next);
    setPlaying(next === 1);
  }

  function reset(replay: boolean) {
    elapsedRef.current = 0;
    setElapsed(0);
    setManualStage(0);
    setPlaying(replay);
    setTour(replay);
    setSelection(0);
    chooseReference(0);
    setDescription(initialDescription);
    setApproval(null);
    setStatus("");
  }

  function reveal() {
    const next = paused ? 2 : 1;
    elapsedRef.current = begins[next];
    setElapsed(begins[next]);
    takeOver(next);
    setApproval(null);
  }

  function setTitle(index: number) {
    takeOver(2);
    setSelection(index);
    setApproval(null);
  }

  function approve() {
    takeOver(4);
    if (typeof crypto.randomUUID !== "function") {
      setStatus("This browser requires a secure local tab to approve the sample.");
      return;
    }
    const revision = crypto.randomUUID();
    const draft: EditorialDraft = {
      schemaVersion: 1,
      revision,
      approvedRevision: revision,
      selectedTitle,
      titles: sampleTitles,
      description: edited,
      hashtags: film.hashtags.join("\n"),
      tags: film.tags.join("\n"),
    };
    if (!editorialProjection(draft).success) {
      setApproval(null);
      setStatus("Add a non-empty plain-text description without angle brackets before approving.");
      return;
    }
    setApproval(draft);
    setStatus("Fictional revision approved.");
  }

  async function copy() {
    if (!isApproved || !approval) return;
    const kit = approvedPublicKit(approval, approval.revision);
    if (!kit) return;
    try {
      await navigator.clipboard.writeText(serializePublicKit(kit));
      setStatus("Fictional kit copied.");
    } catch {
      setStatus("Clipboard unavailable. Download a copy instead.");
    }
  }

  function download(format: ReleaseDownloadFormat) {
    if (!isApproved || !approval) return;
    try {
      if (downloadApprovedRelease(approval, approval.revision, format)) {
        setStatus("Fictional kit download started.");
      }
    } catch {
      setStatus("This browser could not start the download.");
    }
  }

  return (
    <div ref={root} role="region" aria-label="Fictional Aftercut release walkthrough" className={styles.studio} data-paused={paused || (tour && !playing)}>
      <div className={styles.top}>
        <span className={styles.brand}><Clapperboard size={18} /> Local sample</span>
        <ol className={styles.steps}>
          {steps.map((name, i) => <li key={name} aria-current={step === i ? "step" : undefined}>{i > 0 && <span aria-hidden="true">/</span>}{name}</li>)}
        </ol>
        <div className={styles.controls}>
          {!paused && (tour
            ? <button type="button" onClick={() => setPlaying(!playing)}>{playing ? <Pause size={13} /> : <Play size={13} />}{playing ? "Pause tour" : "Resume tour"}</button>
            : <button type="button" onClick={() => reset(true)}><Play size={13} />Replay tour</button>)}
          <button type="button" onClick={() => reset(false)} aria-label="Reset sample walkthrough"><RotateCcw size={16} /></button>
        </div>
      </div>

      {stage === 0 && <div className={styles.brief}>
        <div className={styles.visuals}>
          <div className={styles.deck} aria-label="Interim motion study references">
            {films.map((item, i) => <button key={item.id} type="button"
              aria-label={"Select visual reference " + item.name} aria-pressed={i === reference}
              onFocus={() => takeOver(0)} onClick={() => { takeOver(0); chooseReference(i); }}
              style={{ backgroundImage: "url(/landing/tempo-media/images/" + item.id + ".webp)", rotate: (i - 2) * 5 + "deg", translate: "0 " + (i - 2) ** 2 * 1.5 + "cqw" }}>
              {i === reference && <span><Check size={14} strokeWidth={3} /></span>}
            </button>)}
          </div>
          <span>Visual references are separate from the fictional brief below</span>
        </div>
        <form className={styles.prompt} onSubmit={(event) => { event.preventDefault(); reveal(); }}>
          <label htmlFor="tempo-tour-brief">Night Ferry release brief</label>
          <textarea id="tempo-tour-brief" value={tour && !paused ? brief.slice(0, Math.floor(t / 43)) : brief} readOnly />
          <div><span>Fictional template sample · no AI call</span><button type="submit" className={styles.primary} onFocus={() => takeOver(0)}>Show title options <ArrowRight size={16} /></button></div>
        </form>
      </div>}

      {(stage === 1 || stage === 2) && <div className={styles.results}>
        <div className={styles.titleOptions} role="group" aria-label="Five title strategies">
          {film.strategies.map((strategy, i) => {
            const amount = stage === 1 && !paused ? ease((t - i * 390) / 820) : 1;
            return <button type="button" className={styles.choice} key={strategy.strategy} disabled={stage === 1}
              aria-pressed={stage === 2 && current === i} onFocus={() => takeOver(2)} onClick={() => setTitle(i)}
              style={amount < 1 ? { opacity: .24 + .76 * amount, transform: "translateY(" + (1 - amount) * 17 + "px)", filter: "blur(" + (1 - amount) * 8 + "px)" } : undefined}>
              <span>{String(i + 1).padStart(2, "0")}</span><span>{strategy.strategy}</span><strong>{strategy.title}</strong>{stage === 2 && current === i && <Check size={16} />}
            </button>;
          })}
        </div>
        <div className={styles.bottom}>
          <button type="button" className={styles.back} onClick={() => takeOver(0)}><ArrowLeft size={16} /> Brief</button>
          <span>{stage === 1 ? "Revealing prepared examples…" : "Select one title to carry forward"}</span>
          <button type="button" className={styles.primary} disabled={stage === 1} onFocus={() => takeOver(2)} onClick={() => takeOver(3)}>Edit kit <ArrowRight size={16} /></button>
        </div>
      </div>}

      {stage === 3 && <div className={styles.editing}>
        <div className={styles.editor}>
          <div className={styles.releaseDocument}>
            <small>Night Ferry / Narrative short</small>
            <h3>{title}</h3>
            <label htmlFor="tempo-tour-description">Description</label>
            <textarea id="tempo-tour-description" data-typing={tour && !paused && t >= 850 && t < 3500}
              value={edited} maxLength={5000} onFocus={() => takeOver(3)} onChange={(event) => {
                takeOver(3); setDescription(event.target.value); setApproval(null); setStatus("");
              }} />
          </div>
          <aside className={styles.inspector}>
            <section className={styles.releaseFields}><h3>Hashtags</h3><p>{film.hashtags.join(" ")}</p></section>
            <section className={styles.releaseFields}><h3>YouTube tags</h3><p>{film.tags.join(", ")}</p></section>
          </aside>
        </div>
        <div className={styles.bottom}>
          <button type="button" className={styles.back} onClick={() => takeOver(2)}><ArrowLeft size={16} /> Titles</button>
          <span>Review sample copy before approval</span>
          <button type="button" className={styles.primary} onFocus={() => takeOver(3)} onClick={() => takeOver(4)}>Review kit <ArrowRight size={16} /></button>
        </div>
      </div>}

      {stage === 4 && <div className={styles.preview}>
        <div className={styles.film}>
          <div className={styles.releaseDocument}>
            <small>Fictional release kit / Night Ferry</small>
            <h3>{title}</h3>
            <p>{edited}</p>
            <dl><dt>Hashtags</dt><dd>{film.hashtags.join(" ")}</dd><dt>YouTube tags</dt><dd>{film.tags.join(", ")}</dd></dl>
            <div className={styles.reviewActions} data-approved={isApproved || sampleApprovalAnimation}>
              {isApproved
                ? <><strong><Check size={15} /> Approved sample</strong>
                    <button type="button" onClick={copy}>Copy kit</button>
                    <ReleaseDownloads disabled={false} onDownload={download} /></>
                : sampleApprovalAnimation
                  ? <><strong><Check size={15} /> Illustrated approval</strong>
                      <button type="button" onClick={() => takeOver(4)}>Take over to approve</button></>
                  : <button type="button" className={styles.primary} data-auto-approving={tour && !paused && t >= 650} onFocus={() => takeOver(4)} onClick={approve}><Check size={15} /> Approve revision</button>}
            </div>
            <p className={styles.status} role="status">{status}</p>
          </div>
        </div>
        <div className={styles.bottom}>
          <button type="button" className={styles.back} onClick={() => takeOver(3)}><ArrowLeft size={16} /> Edit</button>
          <span>Fictional sample · never published</span>
          <Link className={styles.next} href="/demo">Explore offline sample <ArrowRight size={16} /></Link>
        </div>
      </div>}
    </div>
  );
}
