"use client";

import { useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";

import { ProviderKeyManager } from "@/app/settings/provider-settings";
import { AccountQuickReview } from "@/app/studio/generate/account-quick-review";
import { useQuickGeneration } from "@/app/studio/generate/use-quick-generation";
import { StudioFrame } from "@/app/studio/studio-frame";
import { BriefModelPicker } from "@/browser/brief-model-picker";
import { BriefPublicReferenceControls } from "@/browser/brief-public-reference-controls";
import {
  briefReferenceAccept, prepareBriefReferenceFiles,
  type BriefReference, type BriefReferenceIssue,
} from "@/browser/brief-reference-files";
import { useGuestDraftExit } from "@/browser/guest-draft-exit";
import { createGuestProject, guestStorageMessage } from "@/browser/guest-project-store";
import { StudioRecentDrafts } from "@/browser/studio-recent-drafts";
import { ProviderModelPicker } from "@/components/inference-identity/ProviderModelPicker";
import { byokPublicInput, byokTopicLength } from "@/services/generation/byok-quick";
import { getProviderCapability, type NamedProviderSelection } from "@/services/generation/provider-catalog";
import { requestedOutputLanguage } from "@/services/generation/quick-language";
import { guestProjectDraft, guestProjectFormats, guestTopicLimit, type GuestProject } from "@/services/guest-project";
import { asReleaseContextDraft, contextScalarFields, releaseContextDraft } from "@/services/release-context";

import styles from "./guest-project-create.module.css";

const promptLimit = contextScalarFields[0][2];
const subscribeReady = () => () => {};
const clientReady = () => true;
const serverReady = () => false;

function ReferenceStill({ blob }: { blob: Blob }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const target = canvas.current;
    if (!target) return;
    let active = true;
    void createImageBitmap(blob).then(bitmap => {
      try {
        if (!active) return;
        target.width = bitmap.width;
        target.height = bitmap.height;
        target.getContext("2d")?.drawImage(bitmap, 0, 0);
      } finally {
        bitmap.close();
      }
    }).catch(() => {});
    return () => { active = false; target.width = target.height = 0; };
  }, [blob]);
  return <canvas ref={canvas} className={styles.thumbnail} role="img" aria-label="Selected reference still" />;
}

export function GuestProjectCreate({ mayCheckAccess }: { mayCheckAccess: boolean }) {
  const [release, setRelease] = useState(0);
  return <GuestProjectComposer key={release} mayCheckAccess={mayCheckAccess}
    focusOnOpen={release > 0} startNewRelease={() => setRelease(previous => previous + 1)} />;
}

function GuestProjectComposer({ mayCheckAccess, focusOnOpen, startNewRelease }: {
  mayCheckAccess: boolean;
  focusOnOpen: boolean;
  startNewRelease: () => void;
}) {
  const router = useRouter();
  const ready = useSyncExternalStore(subscribeReady, clientReady, serverReady);
  const {
    access: quickAccess, checkAccess: quickCheckAccess, choice: quickChoice, choose: quickChoose,
    clearCredential: quickClearCredential, connectKeyInput: quickConnectKeyInput, consent: quickConsent, models: quickModels,
    pending: quickPending, problem: quickProblem, providerName: quickProviderName, resetSelection: quickResetSelection,
    result: quickResult, saved: quickSaved, scheme: quickScheme, selected: quickSelected,
    setConsent: quickSetConsent, setLanguage: quickSetLanguage, setProblem: quickSetProblem, setSingleUse: quickSetSingleUse,
    setTopic: quickSetTopic, setType: quickSetType, stopWaiting: quickStopWaiting, submit: quickSubmit,
    topic: quickTopic, usingSaved: quickUsingSaved,
  } = useQuickGeneration(mayCheckAccess);
  const [prompt, setPrompt] = useState("");
  const [format, setFormat] = useState<NonNullable<GuestProject["type"]> | "">("");
  const [languageChoice, setLanguageChoice] = useState<"en" | "hi" | "">("");
  const language = languageChoice || requestedOutputLanguage(prompt);
  const [manualTitle, setManualTitle] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [references, setReferences] = useState<BriefReference[]>([]);
  const [referencePreviews, setReferencePreviews] = useState<Record<string, boolean>>({});
  const [primaryId, setPrimaryId] = useState<string | null>(null);
  const [keepStill, setKeepStill] = useState(false);
  const [keepTextFiles, setKeepTextFiles] = useState(false);
  const [preparing, setPreparing] = useState(false);
  const [referenceIssues, setReferenceIssues] = useState<BriefReferenceIssue[]>([]);
  const images = references.filter(item => item.kind === "image");
  const textFiles = references.filter(item => item.kind === "text");
  const primaryImage = images.find(item => item.id === primaryId) ?? images[0];
  const [reviewOpen, setReviewOpen] = useState(false);
  const [modelsOpen, setModelsOpen] = useState(false);
  const [settingsSource, setSettingsSource] = useState<"review" | "models" | null>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const briefInput = useRef<HTMLTextAreaElement>(null);
  const fileInput = useRef<HTMLInputElement>(null);
  const attach = useRef<HTMLButtonElement>(null);
  const arrow = useRef<HTMLButtonElement>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const modelTrigger = useRef<HTMLButtonElement>(null);
  const settings = useRef<HTMLDialogElement>(null);
  const settingsOpener = useRef<HTMLButtonElement | null>(null);
  const reviewTitle = useRef<HTMLHeadingElement>(null);
  const reviewOpener = useRef<HTMLElement | null>(null);
  const preparedPrompt = useRef<string | null>(null);
  const busy = useRef(false);
  const selection = useRef(0);
  const reading = useRef(false);
  useEffect(() => () => { selection.current += 1; }, []);
  useEffect(() => {
    const node = briefInput.current;
    if (!node || CSS.supports("field-sizing", "content")) return;
    function size() {
      if (!node) return;
      node.style.height = "auto";
      node.style.height = node.scrollHeight + "px";
    }
    size();
    if (!node.parentElement) return;
    let width = node.getBoundingClientRect().width;
    const observer = new ResizeObserver(entries => {
      const nextWidth = entries[0]?.contentRect.width ?? width;
      if (nextWidth !== width) { width = nextWidth; size(); }
    });
    observer.observe(node.parentElement);
    return () => observer.disconnect();
  }, [prompt]);
  useEffect(() => {
    if (quickResult) heading.current?.focus();
  }, [quickResult]);
  useEffect(() => {
    if (focusOnOpen && ready) briefInput.current?.focus();
  }, [focusOnOpen, ready]);
  useLayoutEffect(() => {
    if (!modelsOpen) return;
    const trigger = modelTrigger.current;
    const picker = document.getElementById("studio-brief-model-picker");
    const composer = trigger?.closest("section");
    if (!trigger || !picker || !composer) return;

    const viewport = window.visualViewport;
    const inset = 10;
    const gap = 6;
    let frame = 0;
    function positionPicker() {
      if (!trigger || !picker) return;
      const anchor = trigger.getBoundingClientRect();
      const left = viewport?.offsetLeft ?? 0;
      const top = viewport?.offsetTop ?? 0;
      const width = viewport?.width ?? document.documentElement.clientWidth;
      const height = viewport?.height ?? document.documentElement.clientHeight;
      const rootFontSize = Number.parseFloat(getComputedStyle(document.documentElement).fontSize) || 16;
      const panelWidth = Math.max(0, Math.min(20 * rootFontSize, width - 2 * inset));
      const maxPanelHeight = 20 * rootFontSize;
      const minLeft = left + inset;
      const maxLeft = Math.max(minLeft, left + width - inset - panelWidth);
      picker.style.inlineSize = panelWidth + "px";
      picker.style.left = Math.min(maxLeft, Math.max(minLeft, anchor.right - panelWidth)) + "px";

      const minTop = top + inset;
      const maxBottom = Math.max(minTop, top + height - inset);
      const belowStart = Math.min(maxBottom, Math.max(minTop, anchor.bottom + gap));
      const aboveEnd = Math.max(minTop, Math.min(maxBottom, anchor.top - gap));
      const availableBelow = maxBottom - belowStart;
      const availableAbove = aboveEnd - minTop;
      const preferredHeight = Math.min(maxPanelHeight, picker.scrollHeight + picker.offsetHeight - picker.clientHeight);
      const above = availableBelow < preferredHeight && availableAbove > availableBelow;
      const panelHeight = Math.min(maxPanelHeight, above ? availableAbove : availableBelow);
      picker.style.maxBlockSize = panelHeight + "px";
      picker.style.top = (above ? aboveEnd - picker.getBoundingClientRect().height : belowStart) + "px";
    }
    function schedulePosition(event?: Event) {
      if (event?.target instanceof Node && picker?.contains(event.target)) return;
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(positionPicker);
    }
    function dismissOutside(event: Event) {
      if (!(event.target instanceof Node) || settings.current?.open ||
        trigger?.contains(event.target) || picker?.contains(event.target)) return;
      setModelsOpen(false);
    }

    positionPicker();
    const observer = new ResizeObserver(() => schedulePosition());
    observer.observe(composer);
    observer.observe(trigger);
    observer.observe(picker);
    window.addEventListener("resize", schedulePosition);
    window.addEventListener("scroll", schedulePosition, true);
    viewport?.addEventListener("resize", schedulePosition);
    viewport?.addEventListener("scroll", schedulePosition);
    document.addEventListener("pointerdown", dismissOutside);
    document.addEventListener("focusin", dismissOutside);
    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
      window.removeEventListener("resize", schedulePosition);
      window.removeEventListener("scroll", schedulePosition, true);
      viewport?.removeEventListener("resize", schedulePosition);
      viewport?.removeEventListener("scroll", schedulePosition);
      document.removeEventListener("pointerdown", dismissOutside);
      document.removeEventListener("focusin", dismissOutside);
    };
  }, [modelsOpen]);
  const draftExit = useGuestDraftExit({
    dirty: Boolean(prompt.trim() || manualTitle.trim() || format || languageChoice || references.length || preparing),
    heading, guardDocument: !quickResult,
    description: "Your release prompt and any attached files will be lost. Keep editing to save a draft first.",
  });

  function newReleaseFromShortcut() {
    if (!ready || busy.current || reading.current || quickPending) return false;
    if (quickResult || !draftExit.guardAction(startNewRelease)) startNewRelease();
    return true;
  }

  async function chooseReferences(files: File[]) {
    if (!files.length || !ready || reading.current || busy.current) return;
    const version = ++selection.current;
    reading.current = true;
    setPreparing(true);
    try {
      const { items, issues } = await prepareBriefReferenceFiles(files, references);
      if (selection.current !== version) return;
      setReferences(current => [...current, ...items]);
      setReferenceIssues(issues);
      if (items.some(item => item.kind === "text")) setKeepTextFiles(false);
    } catch {
      if (selection.current === version) {
        setReferenceIssues([{ id: "unavailable", name: "Files", message: "Could not check these files. Try again." }]);
      }
    } finally {
      if (selection.current === version) { reading.current = false; setPreparing(false); }
    }
  }

  function removeReference(item: BriefReference) {
    if (reading.current || busy.current) return;
    setReferences(current => current.filter(file => file.id !== item.id));
    setReferencePreviews(current => {
      const next = { ...current };
      delete next[item.id];
      return next;
    });
    if (item.id === primaryImage?.id) { setPrimaryId(null); setKeepStill(false); }
    if (item.kind === "text") setKeepTextFiles(false);
    attach.current?.focus();
  }

  function review(trigger: HTMLElement) {
    const next = dialog.current;
    if (!ready || !next || next.open || settings.current?.open || busy.current || reading.current || quickPending) return;
    setModelsOpen(false);
    if (preparedPrompt.current !== prompt) {
      // This is a fresh Studio prompt, never a loaded browser draft. A short
      // valid candidate is visible and editable before the user explicitly
      // approves it. Long/private or invalid material isn't sent or truncated.
      const input = byokPublicInput.safeParse({ topic: prompt, language, ...(format ? { type: format } : {}) });
      quickSetTopic(input.success ? input.data.topic : "");
      preparedPrompt.current = prompt;
    }
    quickSetType(format);
    quickSetLanguage(language);
    quickSetConsent(false);
    quickSetProblem("");
    reviewOpener.current = trigger;
    setReviewOpen(true);
    next.showModal();
    reviewTitle.current?.focus();
  }

  function toggleModels() {
    if (!ready || dialog.current?.open || settings.current?.open || busy.current || reading.current || quickPending) return;
    setModelsOpen(open => !open);
  }

  function closeModels() {
    setModelsOpen(false);
    modelTrigger.current?.focus({ preventScroll: true });
  }

  function chooseBriefModel(selection: NamedProviderSelection) {
    if (!modelsOpen || quickPending || busy.current || reading.current || quickAccess.state !== "ready" ||
      !quickAccess.selections.some(entry => entry.provider === selection.provider && entry.model === selection.model)) return;
    quickChoose({ providerId: selection.provider, modelId: selection.model });
    closeModels();
  }

  function openProviderSettings(opener: HTMLButtonElement, source: "review" | "models") {
    const next = settings.current;
    if (!next || next.open || quickPending || busy.current) return;
    quickClearCredential();
    quickSetConsent(false);
    settingsOpener.current = opener;
    setSettingsSource(source);
    next.showModal();
  }

  async function saveLocal() {
    if (!ready || busy.current || reading.current || quickPending) return;
    const draft = guestProjectDraft.safeParse({ topic: manualTitle.trim() || "Untitled release", language,
      ...(format ? { type: format } : {}) });
    const context = releaseContextDraft.safeParse({ ...asReleaseContextDraft(), brief: prompt });
    if (!draft.success || !context.success) {
      setError("Check the draft name and release prompt before saving.");
      return;
    }
    busy.current = true;
    setSaving(true);
    setError("");
    try {
      const project = await createGuestProject(draft.data, context.data.brief,
        primaryImage ? { prepared: primaryImage.prepared, keepImage: keepStill } : undefined,
        keepTextFiles ? textFiles.map(file => file.prepared) : []);
      draftExit.allowExit();
      router.push("/studio/project/" + project.id);
    } catch (cause) {
      setError(guestStorageMessage(cause));
      busy.current = false;
      setSaving(false);
    }
  }

  const canGenerate = quickAccess.state === "ready" && quickAccess.selections.length > 0;
  const selectedModelLabel = getProviderCapability(quickSelected)?.displayName;
  const unavailableHere = quickAccess.state === "closed" && !mayCheckAccess;
  const reviewStatus = quickPending ? "Waiting for " + quickProviderName + "…" :
    unavailableHere ? "Quick generation isn’t available here." : quickModels.message;

  useEffect(() => {
    if (canGenerate && reviewOpen && !busy.current && dialog.current?.open && !settings.current?.open) {
      reviewTitle.current?.focus();
    }
  }, [canGenerate, reviewOpen]);

  const picker = () => canGenerate
    ? <ProviderModelPicker providers={quickModels.groups} selection={quickChoice} onChange={quickChoose}
        theme={quickScheme} disabled={quickPending || saving} />
    : null;

  const releaseOptions = (
    <div className={styles.optionsGrid}>
      <label className={styles.field}>
        <span>Release format</span>
        <select value={format} disabled={saving || quickPending} onChange={event => {
          const chosen = guestProjectFormats.find(([id]) => id === event.currentTarget.value);
          setFormat(chosen?.[0] ?? ""); quickSetType(chosen?.[0] ?? ""); quickSetConsent(false);
        }}>
          <option value="">No format</option>
          {guestProjectFormats.map(([id, label]) => <option key={id} value={id}>{label}</option>)}
        </select>
      </label>
      <label className={styles.field}>
        <span>Output language</span>
        <select value={languageChoice} disabled={saving || quickPending} onChange={event => {
          const chosen = event.currentTarget.value === "hi" ? "hi" : event.currentTarget.value === "en" ? "en" : "";
          setLanguageChoice(chosen); quickSetLanguage(chosen || requestedOutputLanguage(prompt)); quickSetConsent(false);
        }}>
          <option value="">From prompt ({requestedOutputLanguage(prompt) === "hi" ? "Hindi" : "English"})</option>
          <option value="en">English</option><option value="hi">Hindi</option>
        </select>
      </label>
    </div>
  );

  const manualSave = (
    <div className={styles.manual}>
      <p className={styles.muted}>Save in this browser without sending your brief or files to a provider.</p>
      <label className={styles.field}>
        <span>Draft name (optional)</span>
        <input value={manualTitle} maxLength={guestTopicLimit} autoComplete="off" disabled={saving}
          onChange={event => setManualTitle(event.currentTarget.value)} placeholder="Untitled release" />
      </label>
      {!canGenerate && <details className={styles.options}>
        <summary>Release options</summary>
        {releaseOptions}
      </details>}
      {primaryImage && (
        <label className={styles.check}>
          <input type="checkbox" checked={keepStill} disabled={saving || preparing}
            onChange={event => setKeepStill(event.currentTarget.checked)} />
          <span>Keep a resized still with this draft: <bdi>{primaryImage.name}</bdi>. Otherwise, only its colors are saved. Other images are not saved.</span>
        </label>
      )}
      {textFiles.length > 0 && (
        <label className={styles.check}>
          <input type="checkbox" checked={keepTextFiles} disabled={saving || preparing}
            onChange={event => setKeepTextFiles(event.currentTarget.checked)} />
          <span>Keep text files in this browser until I remove them or delete the draft.</span>
        </label>
      )}
      <button type="button" className={canGenerate ? "guest-quiet" : "studio-primary"} onClick={() => void saveLocal()} disabled={saving || preparing}>
        {saving ? "Saving draft…" : "Save draft on this device"}
      </button>
      {error && <p className="guest-error" role="alert">{error}</p>}
    </div>
  );

  if (quickResult) return (
    <StudioFrame compact surface="generate" title={quickTopic} lead="This kit stays in this tab. Check the copy before exporting."
      onNewReleaseShortcut={newReleaseFromShortcut}
      headingRef={heading} actionHref="/studio/projects" actionLabel="Projects">
      <AccountQuickReview key={quickResult.kit.id} kit={quickResult.kit} />
      <p><Link className="guest-text-link" href="/studio" prefetch={false} target="_blank" rel="noopener noreferrer">
        Start another release (opens in a new tab)
      </Link></p>
    </StudioFrame>
  );

  return (
    <div className={styles.surface}>
      <StudioFrame compact surface="new" headingRef={heading} recentDrafts={<StudioRecentDrafts />}
        onNewReleaseShortcut={newReleaseFromShortcut}
        beforeIntro={
          <ol className={styles.steps} aria-label="Release progress" role="list">
            <li aria-current="step"><span aria-hidden="true">01</span>Brief</li>
            <li><span aria-hidden="true">02</span>Titles &amp; copy</li>
            <li><span aria-hidden="true">03</span>Review &amp; export</li>
          </ol>
        }
        title="What are you releasing?"
        onSignOutConfirmed={draftExit.allowExit}
        onProjectExit={(event, href) => {
          if (busy.current || quickPending) event.preventDefault();
          else draftExit.guardExit(event, href);
        }}>
        {draftExit.prompt}

        <section className={styles.composer} aria-labelledby="studio-brief-title">
          <h2 id="studio-brief-title" className="sr-only">Release brief</h2>
          <div className={styles.writing}>
            <label className="sr-only" htmlFor="release-prompt">Release prompt</label>
            <textarea id="release-prompt" ref={briefInput} rows={1} dir="auto" value={prompt} autoComplete="off"
              maxLength={promptLimit} readOnly={!ready} aria-describedby="studio-prompt-guidance"
              onChange={event => { setPrompt(event.currentTarget.value); setError(""); }}
              placeholder="Describe your release…" />
            <p className="sr-only" id="studio-prompt-guidance">Review what to share before sending. Files stay on this device.</p>
          </div>
          <div className={styles.toolbar} onKeyDown={event => {
            if (event.key !== "Escape" || !modelsOpen || !(event.target instanceof HTMLElement) ||
              (event.target !== modelTrigger.current && !event.target.closest("#studio-brief-model-picker"))) return;
            event.preventDefault();
            event.stopPropagation();
            closeModels();
          }}>
            <div className={styles.generationControls}>
              <span className={styles.mode} title="Quick makes a release kit from a short public topic. Deep is not available yet.">Quick</span>
              <button ref={modelTrigger} type="button" className={styles.modelButton} aria-expanded={modelsOpen}
                aria-controls="studio-brief-model-picker" aria-label={selectedModelLabel ? `Choose model, selected ${selectedModelLabel}` : undefined}
                disabled={!ready || preparing || quickPending || saving} onClick={toggleModels}>
                <span>{selectedModelLabel ?? "Choose model"}</span>
                <svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true" fill="none" stroke="currentColor"
                  strokeWidth="1.4" strokeLinecap="round"><path d="m4.5 6.5 3.5 3.5 3.5-3.5" /></svg>
              </button>
            </div>
            <BriefModelPicker open={modelsOpen} onSelect={chooseBriefModel} {...(quickSelected ? { selection: quickSelected } : {})}
              verifiedRoutes={quickAccess.state === "ready" ? quickAccess.selections : []}
              state={quickAccess.state} statusMessage={quickModels.message} mayCheckAccess={mayCheckAccess}
              onCheckAccess={quickCheckAccess} onProviderSettings={opener => openProviderSettings(opener, "models")}
              theme={quickScheme} disabled={quickPending || saving || preparing} />
            <button ref={arrow} type="button" className={styles.generate} aria-haspopup="dialog"
              disabled={!ready || preparing} aria-label="Generate release kit" title="Generate release kit"
              onClick={event => review(event.currentTarget)}>
              <svg viewBox="0 0 24 24" width="21" height="21" aria-hidden="true" fill="none" stroke="currentColor"
                strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M12 19V5m-5.5 5.5L12 5l5.5 5.5" /></svg>
            </button>
          </div>
        </section>

        <section className={styles.attachmentPanel} aria-labelledby="studio-reference-title"
          data-has-reference={references.length ? "true" : undefined}
          onDragOver={event => {
            if (!event.dataTransfer.types.includes("Files")) return;
            event.preventDefault();
            event.dataTransfer.dropEffect = ready && !reading.current && !busy.current ? "copy" : "none";
          }}
          onDrop={event => {
            if (!event.dataTransfer.types.includes("Files") && !event.dataTransfer.files.length) return;
            event.preventDefault();
            void chooseReferences(Array.from(event.dataTransfer.files));
          }}>
          <div className={styles.attachmentIntro}>
            <h2 id="studio-reference-title">Reference files</h2>
            <p id="studio-reference-help">Drop in images or text notes about your release. Files stay on this device.</p>
          </div>
          <input ref={fileInput} className="sr-only" tabIndex={-1} type="file" aria-label="Reference files"
            accept={briefReferenceAccept} multiple disabled={!ready || preparing} aria-describedby="studio-reference-help"
            onChange={event => { const files = Array.from(event.currentTarget.files ?? []); event.currentTarget.value = "";
              void chooseReferences(files); }} />
          <button ref={attach} type="button" className={styles.attachmentButton} onClick={() => fileInput.current?.click()}
            disabled={!ready || preparing} aria-describedby="studio-reference-help">
            Attach files
          </button>
          {references.length > 0 && <ul role="list" className={styles.referenceList} aria-label="Attached files">
            {references.map(item => {
              const isPrimary = item.id === primaryImage?.id;
              const previewOpen = item.kind === "image" && (referencePreviews[item.id] ?? isPrimary);
              return <li key={item.id} className={styles.referenceRow}>
                {item.kind === "image" ? (
                  <div id={"studio-reference-" + item.id} hidden={!previewOpen}>
                    {previewOpen && <ReferenceStill blob={item.prepared.resized} />}
                  </div>
                ) : <span className={styles.fileType}>TXT</span>}
                <div className={styles.referenceMeta}>
                  <p dir="auto" title={item.name} className={styles.filename}>{item.name}</p>
                  <p className={styles.muted}>{item.kind === "text" ? "Private text" : isPrimary ? "Draft reference" : "This tab only"}</p>
                </div>
                <div className={styles.referenceActions}>
                  {item.kind === "image" && <button type="button" className={styles.quiet} aria-expanded={previewOpen}
                    aria-controls={"studio-reference-" + item.id} aria-label={`${previewOpen ? "Hide" : "Show"} reference: ${item.name}`}
                    onClick={() => setReferencePreviews(current => ({ ...current, [item.id]: !previewOpen }))}>
                    {previewOpen ? "Hide" : "Show"}
                  </button>}
                  {item.kind === "image" && images.length > 1 && <button type="button" className={styles.quiet} aria-pressed={isPrimary}
                    aria-label={`Use as draft reference: ${item.name}`} disabled={preparing}
                    onClick={() => { if (!isPrimary) { setPrimaryId(item.id); setKeepStill(false); } }}>
                    Use for draft
                  </button>}
                  <button type="button" className={styles.iconButton} aria-label={`Remove file: ${item.name}`} title="Remove file"
                    disabled={preparing} onClick={() => removeReference(item)}>
                    <svg viewBox="0 0 20 20" width="16" height="16" aria-hidden="true" fill="none" stroke="currentColor"
                      strokeWidth="1.5" strokeLinecap="round"><path d="m5.5 5.5 9 9m0-9-9 9" /></svg>
                  </button>
                </div>
              </li>;
            })}
          </ul>}
          {referenceIssues.length > 0 && <ul role="list" className={styles.referenceList} aria-label="Files not attached">
            {referenceIssues.map(issue => <li key={issue.id} className={styles.referenceError}>
              <p role="alert"><bdi>{issue.name}</bdi>: {issue.message}</p>
              <button type="button" className={styles.quiet} aria-label={`Dismiss file error: ${issue.name}`} disabled={preparing} onClick={() => {
                setReferenceIssues(current => current.filter(entry => entry.id !== issue.id));
                attach.current?.focus();
              }}>Dismiss</button>
            </li>)}
          </ul>}
          {preparing && <p role="status" className={styles.referenceFeedback}>Checking files on this device…</p>}
        </section>

        <dialog ref={dialog} className={styles.review} aria-labelledby="studio-send-title"
          onCancel={event => { if (saving || quickPending) event.preventDefault(); }}
          onClose={() => {
            setReviewOpen(false);
            quickSetConsent(false);
            quickClearCredential();
            const opener = reviewOpener.current;
            requestAnimationFrame(() => {
              if (opener?.isConnected) opener.focus();
              else arrow.current?.focus();
            });
          }}>
          <div className={styles.dialogHeader}>
            <h2 id="studio-send-title" ref={reviewTitle} tabIndex={-1}>{canGenerate ? "Review what will be sent" : "Save draft on this device"}</h2>
            <button type="button" className={styles.quiet} disabled={saving || quickPending}
              aria-label="Back to prompt" onClick={() => dialog.current?.close()}>Back</button>
          </div>
          <p role="status" className={styles.muted}>{reviewStatus}</p>
          {canGenerate && <form className={styles.reviewForm} method="post" onSubmit={event => void quickSubmit(event)}>
            <div className={styles.field}>
              <label htmlFor="studio-public-topic">Public topic</label>
              <input id="studio-public-topic" value={quickTopic} maxLength={byokTopicLength} autoComplete="off"
                required disabled={quickPending || saving} aria-describedby="studio-public-topic-help"
                onChange={event => { quickSetTopic(event.currentTarget.value); quickSetConsent(false); }} />
              <small id="studio-public-topic-help">Keep it to one public line, up to 280 characters. From your brief, only this topic, format, and language are sent. Files stay on this device.</small>
            </div>
            {releaseOptions}
            <BriefPublicReferenceControls files={references} topic={quickTopic} disabled={quickPending || saving}
              onChange={value => { quickSetTopic(value); quickSetConsent(false); }} />
            {reviewOpen && picker()}
            {quickSelected && <dl className={styles.transferSummary}>
              <div><dt>Provider</dt><dd>{quickProviderName}</dd></div>
              <div><dt>Model</dt><dd><code>{quickSelected.model}</code></dd></div>
            </dl>}
            {quickSelected && !quickPending && <>
              {quickSaved && <label className={styles.check}>
                <input type="checkbox" checked={quickUsingSaved} onChange={event => {
                  quickClearCredential();
                  quickSetSingleUse(!event.currentTarget.checked); quickSetConsent(false); quickSetProblem("");
                }} />
                <span>Use my saved {quickProviderName} key (fingerprint <code>{quickSaved.fingerprint}</code>)</span>
              </label>}
              {!quickUsingSaved && <label className={styles.field}>
                <span>{quickProviderName} key for this request</span>
                <input type="password" ref={quickConnectKeyInput} autoComplete="off" spellCheck={false}
                  autoCapitalize="none" maxLength={256} required onChange={() => quickSetConsent(false)} />
              </label>}
              <p className={styles.muted}>Aftercut can’t verify your billing plan. Failed attempts count too.</p>
              <label className={styles.check}>
                <input type="checkbox" checked={quickConsent} onChange={event => quickSetConsent(event.currentTarget.checked)} />
                <span>Send this public topic, format and language to {quickProviderName} once using {quickSelected.model}. I’ve checked the provider’s free allowance and data terms.</span>
              </label>
              <button type="submit" className="studio-primary" disabled={!quickConsent || saving}>Send and generate</button>
            </>}
            {quickPending && <button type="button" className="guest-quiet" onClick={quickStopWaiting}>Stop waiting</button>}
            {quickProblem && <p className="guest-error" role="alert">{quickProblem}</p>}
          </form>}
          {!quickPending && (canGenerate ? (
            <details className={styles.options}>
              <summary>Save a local draft instead</summary>
              {manualSave}
            </details>
          ) : manualSave)}
          {!quickPending && (
            <div className={styles.reviewSupport}>
              <div className={styles.dialogLinks} data-review-external-links={!mayCheckAccess ? "" : undefined}>
                {(unavailableHere || quickAccess.state === "sign-in") && (
                  <Link href="/login" target="_blank" rel="noopener noreferrer" prefetch={false}>
                    Sign in<span className={!mayCheckAccess ? "sr-only" : undefined}> (opens in a new tab)</span>
                  </Link>
                )}
                {!mayCheckAccess && <>
                  <a href="https://github.com/ThunderKhan/aftercut/blob/main/docs/BYOK-OWNER-PREVIEW.MD"
                    target="_blank" rel="noopener noreferrer">Owner setup<span className="sr-only"> (opens in a new tab)</span></a>
                  <Link href="/settings" target="_blank" rel="noopener noreferrer" prefetch={false}>
                    Settings<span className="sr-only"> (opens in a new tab)</span>
                  </Link>
                </>}
                {mayCheckAccess && <>
                  <button className="guest-quiet" type="button" onClick={quickCheckAccess}
                    disabled={quickAccess.state === "checking" || saving}>
                    {quickAccess.state === "ready" ? "Refresh access" : "Check account access"}
                  </button>
                  <button className="guest-quiet" type="button" aria-haspopup="dialog" disabled={saving}
                    onClick={event => openProviderSettings(event.currentTarget, "review")}>Provider settings</button>
                </>}
              </div>
              {!mayCheckAccess && <p className={styles.reviewLinkNote} aria-hidden="true">Links open in new tabs</p>}
            </div>
          )}
        </dialog>
        <dialog ref={settings} className={styles.review} aria-labelledby="studio-provider-settings"
          onClose={() => {
            setSettingsSource(null);
            const opener = settingsOpener.current;
            settingsOpener.current = null;
            requestAnimationFrame(() => { if (!settings.current?.open && opener?.isConnected) opener.focus(); });
          }}>
          <div className={styles.dialogHeader}>
            <h2 id="studio-provider-settings">Settings</h2>
            <button type="button" className={styles.quiet} onClick={() => settings.current?.close()}>
              {settingsSource === "models" ? "Back to models" : "Back to review"}
            </button>
          </div>
          {settingsSource && <ProviderKeyManager models={quickModels} checkAccess={quickCheckAccess} onKeysChanging={quickResetSelection} inStudio />}
        </dialog>
      </StudioFrame>
    </div>
  );
}
