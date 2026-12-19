"use client";

import { useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";

import { ProviderKeyManager } from "@/app/settings/provider-settings";
import { AccountQuickReview } from "@/app/studio/generate/account-quick-review";
import { useQuickGeneration } from "@/app/studio/generate/use-quick-generation";
import { StudioFrame } from "@/app/studio/studio-frame";
import { BriefGenerationDetails } from "@/browser/brief-generation-details";
import { BriefManualStage } from "@/browser/brief-manual-stage";
import { BriefInlineSend } from "@/browser/brief-inline-send";
import { BriefModelPicker } from "@/browser/brief-model-picker";
import { BriefPublicReferenceControls } from "@/browser/brief-public-reference-controls";
import {
  briefReferenceAccept, prepareBriefReferenceFiles,
  type BriefReference, type BriefReferenceIssue,
} from "@/browser/brief-reference-files";
import { useGuestDraftExit } from "@/browser/guest-draft-exit";
import { createGuestProject, guestStorageMessage } from "@/browser/guest-project-store";
import { StudioRecentDrafts } from "@/browser/studio-recent-drafts";
import { byokPublicInput } from "@/services/generation/byok-quick";
import type { ManualCopyFields } from "@/services/editorial-kit";
import { getProviderCapability, type NamedProviderSelection } from "@/services/generation/provider-catalog";
import { requestedOutputLanguage } from "@/services/generation/quick-language";
import { guestProjectDraft, guestProjectFormats, guestTopicLimit, type GuestProject } from "@/services/guest-project";
import { asReleaseContextDraft, contextScalarFields, releaseContextDraft } from "@/services/release-context";

import styles from "./guest-project-create.module.css";

type ManualStage = "brief" | "copy" | "review";
type ComposerPicker = "mode" | "model";

const pickerIds = { mode: "studio-brief-mode-picker", model: "studio-brief-model-picker" } as const;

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
    access: quickAccess, checkAccess: quickCheckAccess, choose: quickChoose,
    clearCredential: quickClearCredential, connectKeyInput: quickConnectKeyInput, models: quickModels,
    pending: quickPending, problem: quickProblem, providerName: quickProviderName, resetSelection: quickResetSelection,
    result: quickResult, saved: quickSaved, scheme: quickScheme, selected: quickSelected,
    sendFromStudio: quickSendFromStudio, setProblem: quickSetProblem, setSingleUse: quickSetSingleUse,
    setTopic: quickSetTopic, stopWaiting: quickStopWaiting,
    topic: quickTopic, usingSaved: quickUsingSaved,
  } = useQuickGeneration(mayCheckAccess);
  const [prompt, setPrompt] = useState("");
  const [format, setFormat] = useState<NonNullable<GuestProject["type"]> | "">("");
  const [languageChoice, setLanguageChoice] = useState<"en" | "hi" | "">("");
  const language = languageChoice || requestedOutputLanguage(prompt);
  const [stage, setStage] = useState<ManualStage>("brief");
  const [showManualAfterSend, setShowManualAfterSend] = useState(false);
  const [manualCopy, setManualCopy] = useState<ManualCopyFields>({ title: "", description: "", hashtags: "", tags: "" });
  const showQuickResult = Boolean(quickResult && !showManualAfterSend);
  const [manualTitle, setManualTitle] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [references, setReferences] = useState<BriefReference[]>([]);
  const [referencePreviews, setReferencePreviews] = useState<Record<string, boolean>>({});
  const [primaryId, setPrimaryId] = useState<string | null>(null);
  const [keepStill, setKeepStill] = useState(false);
  const [keepTextFiles, setKeepTextFiles] = useState(false);
  const hasManualEdits = Boolean(manualTitle.trim() || keepStill || keepTextFiles ||
    Object.values(manualCopy).some(value => value.trim()));
  const [preparing, setPreparing] = useState(false);
  const [referenceIssues, setReferenceIssues] = useState<BriefReferenceIssue[]>([]);
  const images = references.filter(item => item.kind === "image");
  const textFiles = references.filter(item => item.kind === "text");
  const primaryImage = images.find(item => item.id === primaryId) ?? images[0];
  const [openPicker, setOpenPicker] = useState<ComposerPicker | null>(null);
  const modelsOpen = openPicker === "model";
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [modelNotice, setModelNotice] = useState<{ access: typeof quickAccess; text: string } | null>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const focusStep = useRef(false);
  const briefInput = useRef<HTMLTextAreaElement>(null);
  const fileInput = useRef<HTMLInputElement>(null);
  const attach = useRef<HTMLButtonElement>(null);
  const modeTrigger = useRef<HTMLButtonElement>(null);
  const modelTrigger = useRef<HTMLButtonElement>(null);
  const settings = useRef<HTMLDialogElement>(null);
  const settingsOpener = useRef<HTMLButtonElement | null>(null);
  const busy = useRef(false);
  const selection = useRef(0);
  const reading = useRef(false);
  const noticeTimer = useRef<number | undefined>(undefined);
  useEffect(() => () => window.clearTimeout(noticeTimer.current), []);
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
  }, [prompt, stage, showQuickResult]);
  useEffect(() => {
    if (focusStep.current || showQuickResult) {
      focusStep.current = false;
      heading.current?.focus();
    }
  }, [stage, showQuickResult]);
  useEffect(() => {
    if (focusOnOpen && ready) briefInput.current?.focus();
  }, [focusOnOpen, ready]);
  useLayoutEffect(() => {
    if (!openPicker) return;
    const trigger = (openPicker === "model" ? modelTrigger : modeTrigger).current;
    const picker = document.getElementById(pickerIds[openPicker]);
    const preferredWidthRem = openPicker === "model" ? 14.5 : 11.5;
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
      const panelWidth = Math.max(0, Math.min(preferredWidthRem * rootFontSize, width - 2 * inset));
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
      const preferredHeight = picker.scrollHeight + picker.offsetHeight - picker.clientHeight;
      const above = availableBelow < preferredHeight && availableAbove > availableBelow;
      const panelHeight = above ? availableAbove : availableBelow;
      picker.style.maxBlockSize = panelHeight + "px";
      picker.style.top = (above ? aboveEnd - picker.getBoundingClientRect().height : belowStart) + "px";
      // Let keyboard users scroll even if this view has no selectable routes.
      if (picker.scrollHeight > picker.clientHeight) picker.tabIndex = 0;
      else picker.removeAttribute("tabindex");
    }
    function schedulePosition(event?: Event) {
      if (event?.target instanceof Node && picker?.contains(event.target)) return;
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(positionPicker);
    }
    function dismissOutside(event: Event) {
      if (!(event.target instanceof Node) || settings.current?.open ||
        trigger?.contains(event.target) || picker?.contains(event.target)) return;
      setOpenPicker(null);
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
  }, [openPicker]);
  const draftExit = useGuestDraftExit({
    dirty: Boolean(prompt.trim() || quickTopic.trim() || hasManualEdits || format || languageChoice || references.length || preparing || quickResult),
    heading, guardDocument: !showQuickResult || hasManualEdits,
    description: "Your release prompt, copy, and attached files will be lost if you leave.",
  });

  function newReleaseFromShortcut() {
    if (!ready || busy.current || reading.current || quickPending) return false;
    if ((showQuickResult && !hasManualEdits) || !draftExit.guardAction(startNewRelease)) startNewRelease();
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

  function clearModelNotice() {
    window.clearTimeout(noticeTimer.current);
    noticeTimer.current = undefined;
    setModelNotice(null);
  }

  function showModelNotice(text: string) {
    window.clearTimeout(noticeTimer.current);
    setModelNotice({ access: quickAccess, text });
    noticeTimer.current = window.setTimeout(() => {
      noticeTimer.current = undefined;
      setModelNotice(null);
    }, 5000);
  }

  function moveToStage(next: ManualStage) {
    if (!ready || next === stage || settings.current?.open || busy.current || reading.current || quickPending) return;
    clearModelNotice();
    setOpenPicker(null);
    if (next !== "brief") quickClearCredential();
    setError("");
    focusStep.current = true;
    setStage(next);
  }

  function togglePicker(picker: ComposerPicker) {
    if (!ready || settings.current?.open || busy.current || reading.current || quickPending) return;
    if (picker === "model") clearModelNotice();
    setOpenPicker(open => open === picker ? null : picker);
  }

  function closePicker(picker: ComposerPicker) {
    setOpenPicker(null);
    (picker === "model" ? modelTrigger : modeTrigger).current?.focus({ preventScroll: true });
  }

  function chooseBriefModel(selection: NamedProviderSelection) {
    if (!modelsOpen || quickPending || busy.current || reading.current || quickAccess.state !== "ready" ||
      !quickAccess.selections.some(entry => entry.provider === selection.provider && entry.model === selection.model)) return;
    clearModelNotice();
    quickChoose({ providerId: selection.provider, modelId: selection.model });
    closePicker("model");
  }

  function openProviderSettings(opener: HTMLButtonElement) {
    const next = settings.current;
    if (!ready || !next || next.open || quickPending || busy.current || reading.current) return;
    clearModelNotice();
    setOpenPicker(null);
    quickClearCredential();
    settingsOpener.current = opener;
    setSettingsOpen(true);
    next.showModal();
  }

  async function saveLocal() {
    if (!ready || stage !== "review" || busy.current || reading.current || quickPending) return;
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
        keepTextFiles ? textFiles.map(file => file.prepared) : [], manualCopy);
      draftExit.allowExit();
      router.push("/studio/project/" + project.id + "?view=review");
    } catch (cause) {
      setError(guestStorageMessage(cause));
      busy.current = false;
      setSaving(false);
    }
  }

  const hasVerifiedModels = quickAccess.state === "ready" && quickAccess.selections.length > 0;
  const selectedModelLabel = getProviderCapability(quickSelected)?.displayName;
  const activeNotice = !quickSelected && modelNotice?.access === quickAccess ? modelNotice.text : "";
  const publicInput = byokPublicInput.safeParse({ topic: quickTopic, ...(format ? { type: format } : {}), language });
  const sendLabel = quickResult ? "Review generated kit" : quickSelected ? "Send to " + quickProviderName + " and generate" : "Generate release kit";

  function generateOrNotify() {
    if (!ready || settings.current?.open || busy.current || reading.current || quickPending) return;
    setOpenPicker(null);
    if (quickResult) { setShowManualAfterSend(false); return; }
    if (!quickSelected) {
      const message = hasVerifiedModels ? "Choose a model first." :
        quickAccess.state === "checking" ? "Checking model access…" :
        quickAccess.state === "sign-in" ? "Sign in to check model access." :
        quickAccess.state === "unchecked" && mayCheckAccess ? "Open Model setup to get started." :
        quickAccess.state === "ready" ? "No models are ready for this account." :
        quickAccess.state === "spent" ? "Generation isn’t available for this account right now." :
        "No models available here.";
      showModelNotice(message);
      return;
    }
    if (!publicInput.success) return;
    clearModelNotice();
    void quickSendFromStudio(publicInput.data, quickSelected);
  }

  const releaseOptions = (
    <div className={styles.optionsGrid}>
      <label className={styles.field}>
        <span>Release format</span>
        <select value={format} disabled={saving || quickPending} onChange={event => {
          const chosen = guestProjectFormats.find(([id]) => id === event.currentTarget.value);
          setFormat(chosen?.[0] ?? "");
        }}>
          <option value="">No format</option>
          {guestProjectFormats.map(([id, label]) => <option key={id} value={id}>{label}</option>)}
        </select>
      </label>
      <label className={styles.field}>
        <span>Output language</span>
        <select value={languageChoice} disabled={saving || quickPending} onChange={event => {
          const chosen = event.currentTarget.value === "hi" ? "hi" : event.currentTarget.value === "en" ? "en" : "";
          setLanguageChoice(chosen);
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
      <details className={styles.options}>
        <summary>Release options</summary>
        {releaseOptions}
      </details>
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
      {error && <p className="guest-error" role="alert">{error}</p>}
    </div>
  );

  if (showQuickResult && quickResult) return (
    <StudioFrame compact surface="generate" title={quickTopic} lead="This kit stays in this tab. Check the copy before exporting."
      onNewReleaseShortcut={newReleaseFromShortcut}
      headingRef={heading} actionHref="/studio/projects" actionLabel="Projects" onSettingsExit={draftExit.guardExit}
      {...(hasManualEdits ? { onSignOutConfirmed: draftExit.allowExit, onProjectExit: draftExit.guardExit } : {})}>
      {draftExit.prompt}
      <BriefGenerationDetails receipt={quickResult.generation} theme={quickScheme} />
      <AccountQuickReview key={quickResult.kit.id} kit={quickResult.kit} />
      {hasManualEdits && <button className="guest-quiet" type="button" onClick={() => {
        setShowManualAfterSend(true);
        moveToStage("copy");
      }}>Back to titles &amp; copy</button>}
      <p><Link className="guest-text-link" href="/studio" prefetch={false} target="_blank" rel="noopener noreferrer">
        Start another release (opens in a new tab)
      </Link></p>
    </StudioFrame>
  );

  return (
    <div className={styles.surface} data-brief-stage={stage}>
      <StudioFrame compact surface="new" headingRef={heading} recentDrafts={<StudioRecentDrafts />}
        onNewReleaseShortcut={newReleaseFromShortcut}
        beforeIntro={
          <ol className={styles.steps} aria-label="Release progress" role="list">
            <li aria-current={stage === "brief" ? "step" : undefined}><span aria-hidden="true">01</span>Brief</li>
            <li aria-current={stage === "copy" ? "step" : undefined}>
              {stage === "brief" ? (
                <button type="button" className={styles.manualStep}
                  aria-description="Write your own release copy without a model"
                  disabled={!ready || saving || preparing || quickPending || settingsOpen}
                  onClick={() => moveToStage("copy")}>
                  <span aria-hidden="true">02</span>Titles &amp; copy
                </button>
              ) : <><span aria-hidden="true">02</span>Titles &amp; copy</>}
            </li>
            <li aria-current={stage === "review" ? "step" : undefined}><span aria-hidden="true">03</span>Review &amp; export</li>
          </ol>
        }
        title={stage === "brief" ? "What are you releasing?" : stage === "copy" ? "Titles & copy" : "Review & export"}
        onSignOutConfirmed={draftExit.allowExit}
        onProjectExit={(event, href) => {
          if (busy.current || quickPending) event.preventDefault();
          else draftExit.guardExit(event, href);
        }}>
        {draftExit.prompt}
        {stage === "brief" ? <>
        <p className={activeNotice ? styles.modelNotice : "sr-only"} role="status" aria-atomic="true">
          {activeNotice}
        </p>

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
          <div className={styles.toolbar} data-inline-send={quickSelected && !quickResult ? "" : undefined} onKeyDown={event => {
            if (event.key !== "Escape" || !openPicker || !(event.target instanceof HTMLElement)) return;
            const trigger = (openPicker === "model" ? modelTrigger : modeTrigger).current;
            if (event.target !== trigger && !event.target.closest("#" + pickerIds[openPicker])) return;
            event.preventDefault();
            event.stopPropagation();
            closePicker(openPicker);
          }}>
            <div className={styles.generationControls}>
              <button ref={modeTrigger} type="button" className={styles.modeButton} aria-label="Generation mode: Quick"
                aria-expanded={openPicker === "mode"} aria-controls={pickerIds.mode}
                disabled={!ready || preparing || quickPending || saving || Boolean(quickResult)} onClick={() => togglePicker("mode")}>
                Quick
                <svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true" fill="none" stroke="currentColor"
                  strokeWidth="1.4" strokeLinecap="round"><path d="m4.5 6.5 3.5 3.5 3.5-3.5" /></svg>
              </button>
              <section id={pickerIds.mode} className={styles.modePicker} hidden={openPicker !== "mode"} aria-label="Generation mode">
                <button type="button" className={styles.modeOption} aria-pressed="true" onClick={() => closePicker("mode")}>
                  Quick
                  <svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true" fill="none" stroke="currentColor"
                    strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"><path d="m3 8 3 3 7-7" /></svg>
                </button>
                <button type="button" className={styles.modeOption} aria-label="Deep" aria-describedby="studio-brief-mode-deep-status" disabled>
                  <span>Deep</span>
                  <span id="studio-brief-mode-deep-status">Not available yet</span>
                </button>
              </section>
              <button ref={modelTrigger} type="button" className={styles.modelButton} aria-expanded={modelsOpen}
                aria-controls={pickerIds.model} aria-label={selectedModelLabel ? `Choose model, selected ${selectedModelLabel}` : undefined}
                disabled={!ready || preparing || quickPending || saving || Boolean(quickResult)} onClick={() => togglePicker("model")}>
                <span>{selectedModelLabel ?? "Choose model"}</span>
                <svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true" fill="none" stroke="currentColor"
                  strokeWidth="1.4" strokeLinecap="round"><path d="m4.5 6.5 3.5 3.5 3.5-3.5" /></svg>
              </button>
            </div>
            <BriefModelPicker open={modelsOpen} onSelect={chooseBriefModel} {...(quickSelected ? { selection: quickSelected } : {})}
              verifiedRoutes={quickAccess.state === "ready" ? quickAccess.selections : []}
              state={quickAccess.state} theme={quickScheme} disabled={quickPending || saving || preparing} />
            {quickSelected && !quickResult && <div className={styles.inlineSend}>
              <BriefInlineSend topic={quickTopic} onTopicChange={value => { quickSetTopic(value); quickSetProblem(""); }}
                disabled={quickPending || saving} providerName={quickProviderName} modelId={quickSelected.model}
                releaseOptions={releaseOptions}
                referenceControls={<BriefPublicReferenceControls files={references} topic={quickTopic} disabled={quickPending || saving}
                  onChange={value => { quickSetTopic(value); quickSetProblem(""); }} />}
                credentialControls={!quickPending && <>
                  {quickSaved && <label className={styles.check}>
                    <input type="checkbox" checked={quickUsingSaved} onChange={event => {
                      quickClearCredential();
                      quickSetSingleUse(!event.currentTarget.checked);
                      quickSetProblem("");
                    }} />
                    <span>Use my saved {quickProviderName} key (fingerprint <code>{quickSaved.fingerprint}</code>)</span>
                  </label>}
                  {!quickUsingSaved && <label className={styles.field}>
                    <span>{quickProviderName} key for this request</span>
                    <input type="password" ref={quickConnectKeyInput} autoComplete="off" spellCheck={false}
                      autoCapitalize="none" maxLength={256} required onChange={() => quickSetProblem("")} />
                  </label>}
                </>} />
            </div>}
            <button type="button" className={styles.generate}
              disabled={!ready || preparing || quickPending || saving || Boolean(!quickResult && quickSelected && !publicInput.success)}
              aria-label={sendLabel} title={sendLabel} aria-describedby={quickSelected && !quickResult ? "studio-inline-send-approval" : undefined}
              onClick={generateOrNotify}>
              {quickResult ? <span>Review generated kit</span> : quickSelected && <span>Send</span>}
              <svg viewBox="0 0 24 24" width="21" height="21" aria-hidden="true" fill="none" stroke="currentColor"
                strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M12 19V5m-5.5 5.5L12 5l5.5 5.5" /></svg>
            </button>
            {mayCheckAccess && <button type="button" className={`${styles.quietLink} ${styles.modelSetup}`} aria-haspopup="dialog"
              onClick={event => openProviderSettings(event.currentTarget)} disabled={!ready || preparing || saving || quickPending}>
              Model setup
            </button>}
            {quickPending && <div className={styles.inlineFeedback}>
              <p role="status" className={styles.muted}>Waiting for {quickProviderName}…</p>
              <button type="button" className={styles.quiet} onClick={quickStopWaiting}>Stop waiting</button>
            </div>}
            {quickProblem && <p className={"guest-error " + styles.inlineFeedback} role="alert">{quickProblem}</p>}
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
            <p id="studio-reference-help">Drop in artwork, notes, or subtitles. Files stay on this device.</p>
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
                ) : <span className={styles.fileType}>{item.prepared.kind.toUpperCase()}</span>}
                <div className={styles.referenceMeta}>
                  <p dir="auto" title={item.name} className={styles.filename}>{item.name}</p>
                  <p className={styles.muted}>{item.kind === "text"
                    ? item.prepared.kind === "srt" ? "Private subtitles" : "Private text"
                    : isPrimary ? "Draft reference" : "This tab only"}</p>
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

        </> : <BriefManualStage stage={stage} copy={manualCopy} saving={saving} saveOptions={manualSave}
          saveAction={<button type="button" className="studio-primary" onClick={() => void saveLocal()} disabled={saving || preparing}>
            {saving ? "Saving draft…" : "Save draft on this device"}
          </button>}
          onFieldChange={(field, value) => setManualCopy(current => ({ ...current, [field]: value }))}
          onBack={() => moveToStage(stage === "review" ? "copy" : "brief")} onReview={() => moveToStage("review")} />}

        <dialog ref={settings} className={styles.review} aria-labelledby="studio-provider-settings"
          onClose={() => {
            setSettingsOpen(false);
            const opener = settingsOpener.current;
            settingsOpener.current = null;
            requestAnimationFrame(() => { if (!settings.current?.open && opener?.isConnected) opener.focus(); });
          }}>
          <div className={styles.dialogHeader}>
            <h2 id="studio-provider-settings">Settings</h2>
            <button type="button" className={styles.quiet} onClick={() => settings.current?.close()}>
              Close settings
            </button>
          </div>
          {settingsOpen && <ProviderKeyManager models={quickModels} checkAccess={quickCheckAccess} onKeysChanging={quickResetSelection} inStudio />}
        </dialog>
      </StudioFrame>
    </div>
  );
}
