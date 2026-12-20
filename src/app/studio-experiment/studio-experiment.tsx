"use client";

import { useLayoutEffect, useRef, useState } from "react";
import Image from "next/image";

import { ExperimentPublishPreview } from "./experiment-publish-preview";
import { ExperimentTitles } from "./experiment-titles";
import styles from "./studio-experiment.module.css";

const stages = ["Brief", "Titles & copy", "Review & export"] as const;
const sampleTopic = "A short waterfront drama about a woman who lets the last ferry leave without her.";
const sampleBrief = "Blue Hour follows a woman who lets the last ferry leave without her. Focus the copy on the choice she faces, not why she stays.";
const originalTitles = [
  { id: "cinematic", strategy: "Cinematic", title: "The Last Ferry Home | Blue Hour", why: "The final crossing provides a cinematic hook without giving away the choice." },
  { id: "emotional", strategy: "Emotional", title: "When Home Is One Boat Away", why: "The title puts the viewer in the character’s predicament." },
  { id: "curiosity", strategy: "Curiosity", title: "Why Did She Stay on the Pier?", why: "The question makes the decision central without spoiling the answer." },
  { id: "discovery", strategy: "Discovery", title: "Blue Hour | A Waterfront Short Film", why: "The title puts the setting and format right in the search result." },
  { id: "minimalist", strategy: "Minimalist", title: "Blue Hour", why: "A simple title lets the artwork establish the atmosphere." },
];
const initialTitleId = originalTitles[0]?.id ?? "";
const defaultCopy = {
  description: "The last ferry pulls away. On the pier, a woman has a ticket in her pocket and a decision she can’t take back.\n\nBlue Hour is a fictional short film about the quiet moment when leaving and staying stop being opposites.",
  hashtags: "#BlueHour\n#ShortFilm\n#WaterfrontDrama",
  tags: "Blue Hour\nshort film\nwaterfront drama\nlast ferry",
};
const configuredChoices = [
  { provider: "Groq", name: "GPT-OSS 20B", mark: "/ai-identity/brief-groq.svg" },
] as const;
type Model = typeof configuredChoices[number];
type Copy = typeof defaultCopy;
type ExportKit = { title: string; description: string; hashtags: string[]; tags: string[] };
type FileFormat = "txt" | "md" | "json";

function Icon({ name }: { name: "arrow" | "chevron" | "folder" | "new" | "sun" | "check" | "reset" | "download" }) {
  const paths = {
    arrow: "M12 19V5m-5.5 5.5L12 5l5.5 5.5",
    chevron: "m6 9 6 6 6-6",
    folder: "M3 7V5a1 1 0 0 1 1-1h5l2 2h9a1 1 0 0 1 1 1v11a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V7Z",
    new: "M12 5H5v14h14v-7m-9 2 2.6-.5L21 5l-2-2-8.5 8.5L10 14Z",
    sun: "M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19m0-14-1.5 1.5m-11 11L5 19m7-11a4 4 0 1 0 0 8 4 4 0 0 0 0-8Z",
    check: "m5 12 4 4L19 6",
    reset: "M4 8V4m0 4h4M4 8a9 9 0 1 1 .2 8",
    download: "M12 3v12m-4-4 4 4 4-4M5 16v4h14v-4",
  };
  return <svg width={20} height={20} viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor"
    strokeWidth={1.7} strokeLinecap="round" strokeLinejoin="round"><path d={paths[name]} /></svg>;
}

function Still({ small = false }: { small?: boolean }) {
  // Existing authored Aftercut fixture still, never an upload or a private asset.
  return <Image src="/landing/proof/blue-hour.webp" width={960} height={540}
    alt={small ? "" : "Fictional film still: a woman watches the last ferry leave the pier at dusk."}
    className={styles.still} unoptimized />;
}

function list(s: string) { return s.split("\n").map(line => line.trim()).filter(Boolean); }
function textFor(kit: ExportKit, format: FileFormat) {
  if (format === "json") return JSON.stringify(kit, null, 2) + "\n";
  if (format === "md") return "# " + kit.title + "\n\n" + kit.description + "\n\n" +
    "## Hashtags\n" + kit.hashtags.join(" ") + "\n\n## YouTube tags\n" + kit.tags.map(tag => "- " + tag).join("\n") + "\n";
  return [kit.title, kit.description, kit.hashtags.join(" "), kit.tags.join("\n")].filter(Boolean).join("\n\n") + "\n";
}

export function StudioExperiment() {
  const [stage, setStage] = useState(0);
  const [light, setLight] = useState(false);
  const [brief, setBrief] = useState(sampleBrief);
  const [topic, setTopic] = useState("");
  const [lastStagedTopic, setLastStagedTopic] = useState("");
  const [model, setModel] = useState<Model | null>(null);
  const [picker, setPicker] = useState(false);
  const [settings, setSettings] = useState(false);
  const [modelsEnabled, setModelsEnabled] = useState(true);
  const [copy, setCopy] = useState<Copy>(defaultCopy);
  const [titles, setTitles] = useState(originalTitles);
  const [selected, setSelected] = useState(initialTitleId);
  const [openedCopy, setOpenedCopy] = useState(false);
  const [approval, setApproval] = useState<ExportKit | null>(null);
  const [saved, setSaved] = useState<ExportKit | null>(null);
  const [showSaved, setShowSaved] = useState(false);
  const [status, setStatus] = useState("");
  const [copiedText, setCopiedText] = useState("");
  const heading = useRef<HTMLHeadingElement>(null);
  const editor = useRef<HTMLTextAreaElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const savedSampleButton = useRef<HTMLButtonElement>(null);
  const focusHeading = useRef(false);
  useLayoutEffect(() => {
    if (!focusHeading.current) return;
    focusHeading.current = false;
    heading.current?.focus();
  }, [stage]);

  const currentTitle = titles.find(title => title.id === selected)?.title ?? "";
  const canReview = Boolean(currentTitle.trim() && copy.description.trim());
  const validTopic = Boolean(topic.trim()) && topic.trim() !== lastStagedTopic && !/[\n\r]/u.test(topic.trim());

  function go(next: number) {
    if (next === stage || (next === 2 && (!openedCopy || !canReview))) return;
    if (next === 1) setOpenedCopy(true);
    setPicker(false);
    setSettings(false);
    setShowSaved(false);
    focusHeading.current = true;
    setStage(next);
  }
  function invalidateApproval() { setApproval(null); setCopiedText(""); setStatus(""); }
  function selectTitle(id: string) {
    if (selected === id) return;
    setSelected(id);
    invalidateApproval();
  }
  function editTitle(title: string) {
    setTitles(items => items.map(item => item.id === selected ? { ...item, title } : item));
    invalidateApproval();
  }
  function applyCopyField(field: keyof Copy, value: string) {
    setCopy(previous => ({ ...previous, [field]: value }));
    invalidateApproval();
  }
  function sendSample() {
    if (!model || !validTopic) return;
    setLastStagedTopic(topic.trim());
    go(1);
    setStatus("Prepared example loaded. No request was sent.");
  }
  function choose(next: Model | null) {
    setModel(next);
    setPicker(false);
    editor.current?.focus();
  }
  function approve() {
    if (!canReview || stage !== 2) return;
    setApproval({ title: currentTitle, description: copy.description, hashtags: list(copy.hashtags), tags: list(copy.tags) });
    setStatus("Approved for this tab.");
    window.requestAnimationFrame(() => document.getElementById("experiment-approved")?.focus());
  }
  async function copyKit(kit: ExportKit) {
    const text = textFor(kit, "txt");
    try {
      await navigator.clipboard.writeText(text);
      setStatus("Fictional release kit copied.");
    } catch {
      setCopiedText(text);
      setStatus("Clipboard unavailable. Select and copy the text below.");
    }
  }
  function download(kit: ExportKit, format: FileFormat) {
    const type = format === "json" ? "application/json" : format === "md" ? "text/markdown" : "text/plain";
    const path = URL.createObjectURL(new Blob([textFor(kit, format)], { type: type + ";charset=utf-8" }));
    const link = document.createElement("a");
    link.href = path;
    link.download = "aftercut-fictional-release." + format;
    link.click();
    window.setTimeout(() => URL.revokeObjectURL(path), 1000);
    setStatus("Fictional " + format.toUpperCase() + " download requested.");
  }
  function reset() {
    setBrief(sampleBrief); setTopic(""); setLastStagedTopic(""); setModel(null); setPicker(false); setSettings(false); setModelsEnabled(true);
    setTitles(originalTitles); setSelected(initialTitleId); setCopy(defaultCopy); setOpenedCopy(false);
    setSaved(null); setShowSaved(false); invalidateApproval(); go(0);
    if (stage === 0) editor.current?.focus();
  }

  const briefPanel = <section className={styles.briefPanel} aria-label="Release brief">
    <div className={styles.composer}>
      <label htmlFor="experiment-prompt">{model ? "Public topic" : "Private brief"}</label>
      <textarea id="experiment-prompt" ref={editor} rows={stage === 0 ? 3 : 4}
        maxLength={model ? 280 : 12000} enterKeyHint={model ? "send" : undefined} dir="auto"
        placeholder="Describe your release…" value={model ? topic : brief} autoComplete="off"
        aria-describedby={model ? "experiment-prompt-destination" : undefined}
        onChange={event => model ? setTopic(event.currentTarget.value) : setBrief(event.currentTarget.value)}
        onKeyDown={event => {
          if (!model || event.key !== "Enter" || event.shiftKey || event.ctrlKey || event.altKey || event.metaKey ||
            event.nativeEvent.isComposing || event.nativeEvent.keyCode === 229) return;
          event.preventDefault();
          if (!event.repeat) sendSample();
        }} />
      {model && <p className={styles.destination} id="experiment-prompt-destination">
        Simulation: only this topic would go to {model.provider}. Nothing is sent here.
      </p>}
      <div className={styles.composerBar} onKeyDown={event => {
        if (event.key === "Escape" && picker) { setPicker(false); trigger.current?.focus(); }
      }}>
        <div className={styles.pickAnchor}>
          <button type="button" className={styles.quiet} ref={trigger}
            aria-expanded={picker} aria-controls="experiment-models" onClick={() => setPicker(open => !open)}>
            <span>{model?.name ?? "Choose model"}</span><Icon name="chevron" />
          </button>
          <section className={styles.picker} id="experiment-models" aria-label="Choose a model" hidden={!picker}>
            {modelsEnabled ? configuredChoices.map(choice => <div key={choice.name}>
              <p className={styles.provider}><Image src={choice.mark} width={19} height={19} alt="" unoptimized />{choice.provider}</p>
              <button type="button" aria-pressed={model?.name === choice.name} className={styles.choice} onClick={() => choose(choice)}>
                {choice.name}
              </button>
            </div>) : <p className={styles.note}>No verified models.</p>}
            {model && <button type="button" className={styles.choice} onClick={() => choose(null)}>Private brief (no model)</button>}
            {!modelsEnabled && <button type="button" className={styles.choice} onClick={() => { setPicker(false); setSettings(true); }}>
              Provider settings
            </button>}
          </section>
        </div>
        <button type="button" className={styles.send} aria-label={model ? `Send to ${model.provider} (simulation)` : "Send sample topic"}
          title={model ? `Send to ${model.provider} (simulation)` : "Choose a model to send"}
          aria-describedby={model ? "experiment-prompt-destination" : undefined} disabled={!model || !validTopic} onClick={sendSample}>
          <Icon name="arrow" />
        </button>
      </div>
    </div>
    {model && !topic && <button type="button" className={styles.textAction} onClick={() => { setTopic(sampleTopic); editor.current?.focus(); }}>
      Use sample topic
    </button>}
    {stage === 0 && <>
      <div className={styles.reference}>
        <Still small />
        <div><strong>Blue Hour artwork</strong><p>Fictional reference · included locally</p></div>
      </div>
      <div className={styles.briefActions}>
        <button type="button" className={styles.textAction} onClick={() => setSettings(open => !open)} aria-expanded={settings}>
          Provider settings
        </button>
        {!openedCopy && !model && <button type="button" className={styles.textAction} onClick={() => go(1)}>Continue without a model</button>}
      </div>
    </>}
    {settings && <section aria-label="Preview provider settings" className={styles.settings}>
      <label><input type="checkbox" checked={modelsEnabled} onChange={event => {
        setModelsEnabled(event.currentTarget.checked);
        if (!event.currentTarget.checked) setModel(null);
      }} /> Simulate a verified Groq connection</label>
      <p className={styles.note}>Only changes this preview. No account or key is used.</p>
    </section>}
  </section>;

  return <div className={styles.shell} data-experiment-theme={light ? "light" : "dark"} data-studio-design-experiment="">
    <a className={styles.skip} href="#experiment-main">Skip to content</a>
    <aside className={styles.rail} aria-label="Experiment tools">
      <Image src="/landing-tempo/aftercut-icon.svg" width={30} height={30} alt="Aftercut Studio" unoptimized />
      <button type="button" aria-label="Replay the sample" title="Replay the sample" onClick={reset}><Icon name="new" /></button>
      <button ref={savedSampleButton} type="button" aria-label="Saved sample in this tab" aria-pressed={showSaved}
        title="Saved sample in this tab" disabled={!saved} onClick={() => setShowSaved(open => !open)}><Icon name="folder" /></button>
      <button type="button" aria-label={light ? "Use dark theme" : "Use light theme"}
        title={light ? "Use dark theme" : "Use light theme"} className={styles.theme} onClick={() => setLight(value => !value)}><Icon name="sun" /></button>
    </aside>
    <main id="experiment-main" className={styles.canvas} tabIndex={-1}>
      <header className={styles.frameHeader}>
        <p><strong>Design experiment</strong> <span>· Fictional sample · Nothing is sent or published</span></p>
        <button type="button" className={styles.textAction} onClick={reset}><Icon name="reset" /> Reset sample</button>
      </header>
      <nav aria-label="Release progress" className={styles.steps}>
        <ol>{stages.map((name, index) => <li key={name}>
          <button type="button" aria-current={stage === index ? "step" : undefined} disabled={index === 2 && (!openedCopy || !canReview)}
            onClick={() => go(index)}><span aria-hidden="true">0{index + 1}</span>{name}</button>
        </li>)}</ol>
      </nav>
      <div className={styles.work}>
        <h1 tabIndex={-1} ref={heading}>{stage === 0 ? "What are you releasing?" : stages[stage]}</h1>
        <p className={styles.stageLead}>{stage === 0 ? "Start with what viewers need to know." :
          stage === 1 ? "Choose the angle, then make the words yours." : "See what viewers will see before you approve."}</p>
        {showSaved && saved && <div role="region" aria-label="Saved sample in this tab" className={styles.savedPanel}>
          <strong>{saved.title}</strong><p>Approved copy saved for this preview only. Reloading clears it.</p>
          <button type="button" className={styles.textAction} onClick={() => { setShowSaved(false); savedSampleButton.current?.focus(); }}>Close saved sample</button>
        </div>}
        <div className={styles.flow} data-stage={stage}>
          <div className={styles.briefSlot}>{briefPanel}</div>
          {stage === 1 && <section className={styles.activePanel} aria-label="Titles and release copy">
            <ExperimentTitles options={titles.map((item, index) => item.title === originalTitles[index]?.title ? item : { ...item, why: "" })} selectedId={selected} onSelect={selectTitle} onTitle={editTitle}
              description={copy.description} hashtags={copy.hashtags} tags={copy.tags}
              onCopyField={applyCopyField} onReview={() => go(2)} canReview={canReview} />
          </section>}
          {stage === 2 && <section className={styles.activePanel} aria-label="Review release copy">
            <ExperimentPublishPreview title={currentTitle} description={copy.description} hashtags={copy.hashtags} artwork={<Still />} />
            <div className={styles.handoff}>
              {!approval ? <>
                <p className={styles.note}>Check the title, credits, and spoilers. Approval doesn’t publish anything.</p>
                <div className={styles.actions}>
                  <button type="button" className={styles.quiet} onClick={() => go(1)}>Edit copy</button>
                  <button type="button" className={styles.primary} onClick={approve}>Approve copy</button>
                </div>
              </> : <>
                <div className={styles.approvedLine}>
                  <p id="experiment-approved" tabIndex={-1}><Icon name="check" /> Approved in this tab</p>
                  <button type="button" className={styles.textAction} onClick={() => go(1)}>Edit copy</button>
                </div>
                <div className={styles.actions}>
                  <button type="button" className={styles.primary} onClick={() => void copyKit(approval)}>Copy release kit</button>
                  <details className={styles.downloads}>
                    <summary><Icon name="download" /> Download</summary>
                    <div className={styles.downloadList}>
                      <button type="button" onClick={() => download(approval, "txt")}>TXT</button>
                      <button type="button" onClick={() => download(approval, "md")}>Markdown</button>
                      <button type="button" onClick={() => download(approval, "json")}>JSON</button>
                    </div>
                  </details>
                  <button type="button" className={styles.quiet} onClick={() => {
                    setSaved(approval); setStatus("Saved in this tab only. Reloading clears the sample.");
                  }}>Save in this tab</button>
                </div>
                {copiedText && <label className={styles.copyFallback}>Release kit text<textarea readOnly value={copiedText} /></label>}
              </>}
            </div>
            <details className={styles.disclosure}>
              <summary>Exact export fields</summary>
              <dl>
                <div><dt>Title</dt><dd dir="auto">{currentTitle}</dd></div>
                <div><dt>Description</dt><dd dir="auto">{copy.description}</dd></div>
                <div><dt>Hashtags</dt><dd dir="auto">{copy.hashtags || "None"}</dd></div>
                <div><dt>YouTube tags</dt><dd dir="auto">{copy.tags || "None"}</dd></div>
              </dl>
            </details>
            <details className={styles.disclosure}>
              <summary>About this sample</summary>
              <p>Prepared copy and a fictional thumbnail. No model ran, and there are no generation metrics.</p>
            </details>
          </section>}
        </div>
        {stage !== 2 && status && <p className={styles.notice}>{status}</p>}
        <p role="status" className={stage === 2 && status ? styles.notice : "sr-only"}>{status}</p>
      </div>
    </main>
  </div>;
}
