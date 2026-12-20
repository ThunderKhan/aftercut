"use client";

import { useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";

import { AccountQuickReview } from "@/app/studio/generate/account-quick-review";
import { useQuickGeneration } from "@/app/studio/generate/use-quick-generation";
import { StudioFrame } from "@/app/studio/studio-frame";
import { BriefExactBackdrop, BriefExactOutline } from "@/browser/brief-exact-shaders";
import { StudioRecovery } from "@/browser/studio-recovery";
import { appendBriefPublicCue, briefImageColorCue, briefReferenceExcerpt } from "@/services/generation/brief-public-cues";
import { BriefManualStage } from "@/browser/brief-manual-stage";
import { BriefModelPicker } from "@/browser/brief-model-picker";
import {
  briefReferenceAccept, prepareBriefReferenceFiles,
  type BriefReference, type BriefReferenceIssue,
} from "@/browser/brief-reference-files";
import { useGuestDraftExit } from "@/browser/guest-draft-exit";
import { useStudioTrayMotion } from "@/browser/use-studio-tray-motion";
import { createGuestProject, guestStorageMessage } from "@/browser/guest-project-store";
import { StudioRecentDrafts } from "@/browser/studio-recent-drafts";
import {
  AcceptedReferenceRing, studioReferenceFeedbackTarget, useAcceptedReferenceRing,
} from "@/browser/studio-micro-feedback";
import { byokPublicInput, byokTopicLength } from "@/services/generation/byok-quick";
import type { ManualCopyFields } from "@/services/editorial-kit";
import { getProviderCapability, type NamedProviderSelection } from "@/services/generation/provider-catalog";
import { requestedOutputLanguage } from "@/services/generation/quick-language";
import { guestProjectDraft, guestProjectFormats, guestTopicLimit, type GuestProject } from "@/services/guest-project";
import { asReleaseContextDraft, contextScalarFields, releaseContextDraft } from "@/services/release-context";

import styles from "./guest-project-create.module.css";

const manualSteps = [
  ["brief", "01", "Brief"],
  ["copy", "02", "Titles & copy"],
  ["review", "03", "Review & export"],
] as const;
type ManualStage = (typeof manualSteps)[number][0];
const modelPickerId = "studio-brief-model-picker";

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

export function GuestProjectCreate({ mayCheckAccess, ordinaryByok = false }: {
  mayCheckAccess: boolean;
  ordinaryByok?: boolean;
}) {
  const [release, setRelease] = useState(0);
  return <GuestProjectComposer key={release} mayCheckAccess={mayCheckAccess} ordinaryByok={ordinaryByok}
    focusOnOpen={release > 0} startNewRelease={() => setRelease(previous => previous + 1)} />;
}

function GuestProjectComposer({ mayCheckAccess, focusOnOpen, startNewRelease, ordinaryByok }: {
  mayCheckAccess: boolean;
  ordinaryByok: boolean;
  focusOnOpen: boolean;
  startNewRelease: () => void;
}) {
  const router = useRouter();
  const ready = useSyncExternalStore(subscribeReady, clientReady, serverReady);
  const {
    access: quickAccess, accessExpired: quickAccessExpired, checkAccess: quickCheckAccess, choose: quickChoose, canRetryAccess: quickCanRetry,
    checkStatus: quickCheckStatus, coolingDown: quickCoolingDown, readinessIssues: quickReadinessIssues,
    checkAccessOnOpen: quickCheckOnOpen, editorSelection: quickDestination, invalidateOrdinaryModelAccess: quickInvalidateAccess,
    pickerRefreshRequired: quickPickerRefreshRequired,
    clearCredential: quickClearCredential, connectKeyInput: quickConnectKeyInput, models: quickModels,
    pending: quickPending, problem: quickProblem, providerName: quickProviderName,
    refreshingSelectedAccess: quickRefreshingAccess,
    result: quickResult, saved: quickSaved, scheme: quickScheme, selected: quickSelected,
    sendFromStudio: quickSendFromStudio, setProblem: quickSetProblem, setSingleUse: quickSetSingleUse,
    setTopic: quickSetTopic, stopWaiting: quickStopWaiting,
    topic: quickTopic, usingSaved: quickUsingSaved,
  } = useQuickGeneration(mayCheckAccess, true, ordinaryByok);
  const [prompt, setPrompt] = useState("");
  // One editor, two independent buffers. Neither mode initializes or changes the other.
  const writingForModel = Boolean(quickDestination);
  const editorValue = writingForModel ? quickTopic : prompt;
  const [shaderFocus, setShaderFocus] = useState(false);
  const shaderFocusPlayed = useRef(false);

  function showBriefFocus() {
    if (shaderFocusPlayed.current) return;
    shaderFocusPlayed.current = true;
    setShaderFocus(true);
  }
  const [format, setFormat] = useState<NonNullable<GuestProject["type"]> | "">("");
  const [languageChoice, setLanguageChoice] = useState<"en" | "hi" | "">("");
  const language = languageChoice || requestedOutputLanguage(prompt);
  const [stage, setStage] = useState<ManualStage>("brief");
  const sendIntent = useRef(0);
  function cancelSendIntent() { sendIntent.current += 1; }
  const { brief: briefTray, work: workTray, titles: titlesTray, capture: captureTrays } = useStudioTrayMotion(stage);
  function openStage(next: ManualStage) {
    cancelSendIntent();
    captureTrays(next);
    setStage(next);
  }
  const [hasOpenedCopy, setHasOpenedCopy] = useState(false);
  const [showGeneration, setShowGeneration] = useState(false);
  const [generatedCopy, setGeneratedCopy] = useState<ManualCopyFields | null>(null);
  const [generatedTitle, setGeneratedTitle] = useState("");
  const [manualCopy, setManualCopy] = useState<ManualCopyFields>({ title: "", description: "", hashtags: "", tags: "" });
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
  const [modelsOpen, setModelsOpen] = useState(false);
  const [modelNotice, setModelNotice] = useState<{ access: typeof quickAccess; text: string } | null>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const focusStep = useRef(false);
  const briefInput = useRef<HTMLTextAreaElement>(null);
  const fileInput = useRef<HTMLInputElement>(null);
  const attach = useRef<HTMLButtonElement>(null);
  const acceptedRing = useAcceptedReferenceRing();
  const modelTrigger = useRef<HTMLButtonElement>(null);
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
  }, [editorValue, stage]);
  useEffect(() => {
    if (focusStep.current) {
      focusStep.current = false;
      heading.current?.focus();
    }
  }, [stage]);
  useEffect(() => {
    if (focusOnOpen && ready) briefInput.current?.focus();
  }, [focusOnOpen, ready]);
  useLayoutEffect(() => {
    if (!modelsOpen) return;
    const trigger = modelTrigger.current;
    const picker = document.getElementById(modelPickerId);
    const preferredWidthRem = 14.5;
    const composer = trigger?.closest("section");
    if (!trigger || !picker || !composer) return;
    const briefPane = composer.closest("." + styles.briefPane);

    const viewport = window.visualViewport;
    const inset = 10;
    const gap = 6;
    let frame = 0;
    function positionPicker() {
      if (!trigger || !picker || !composer) return;
      const anchor = trigger.getBoundingClientRect();
      const left = viewport?.offsetLeft ?? 0;
      const top = viewport?.offsetTop ?? 0;
      const width = viewport?.width ?? document.documentElement.clientWidth;
      const height = viewport?.height ?? document.documentElement.clientHeight;
      const rootFontSize = Number.parseFloat(getComputedStyle(document.documentElement).fontSize) || 16;
      const panelWidth = Math.max(0, Math.min(preferredWidthRem * rootFontSize, width - 2 * inset));
      const minLeft = left + inset;
      const maxLeft = Math.max(minLeft, left + width - inset - panelWidth);
      const panelLeft = Math.min(maxLeft, Math.max(minLeft, anchor.right - panelWidth));
      picker.style.inlineSize = panelWidth + "px";
      picker.style.left = panelLeft + "px";

      const minTop = top + inset;
      const maxBottom = Math.max(minTop, top + height - inset);
      const belowStart = Math.min(maxBottom, Math.max(minTop, anchor.bottom + gap));
      const aboveEnd = Math.max(minTop, Math.min(maxBottom, anchor.top - gap));
      const availableBelow = maxBottom - belowStart;
      const availableAbove = aboveEnd - minTop;
      const preferredHeight = picker.scrollHeight + picker.offsetHeight - picker.clientHeight;
      const usefulBelow = Math.max(16 * rootFontSize, preferredHeight - 3 * rootFontSize);
      const above = availableBelow < Math.min(preferredHeight, usefulBelow) && availableAbove > availableBelow;
      const room = above ? availableAbove : availableBelow;
      picker.style.maxBlockSize = Math.max(0, room) + "px";
      const pickerHeight = picker.getBoundingClientRect().height;
      const pickerTop = above ? aboveEnd - pickerHeight : belowStart;
      picker.style.top = pickerTop + "px";
      // Let keyboard users scroll even if this view has no selectable routes.
      if (picker.scrollHeight > picker.clientHeight) picker.tabIndex = 0;
      else if (document.activeElement === picker) picker.tabIndex = -1;
      else picker.removeAttribute("tabindex");
    }
    function schedulePosition(event?: Event) {
      if (event?.target instanceof Node && picker?.contains(event.target)) return;
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(positionPicker);
    }
    function dismissOutside(event: Event) {
      if (!(event.target instanceof Node) ||
        trigger?.contains(event.target) || picker?.contains(event.target)) return;
      setModelsOpen(false);
    }

    positionPicker();
    const observer = new ResizeObserver(() => schedulePosition());
    observer.observe(composer);
    observer.observe(trigger);
    observer.observe(picker);
    briefPane?.addEventListener("animationend", schedulePosition);
    window.addEventListener("resize", schedulePosition);
    window.addEventListener("scroll", schedulePosition, true);
    viewport?.addEventListener("resize", schedulePosition);
    viewport?.addEventListener("scroll", schedulePosition);
    document.addEventListener("pointerdown", dismissOutside);
    document.addEventListener("focusin", dismissOutside);
    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
      briefPane?.removeEventListener("animationend", schedulePosition);
      window.removeEventListener("resize", schedulePosition);
      window.removeEventListener("scroll", schedulePosition, true);
      viewport?.removeEventListener("resize", schedulePosition);
      viewport?.removeEventListener("scroll", schedulePosition);
      document.removeEventListener("pointerdown", dismissOutside);
      document.removeEventListener("focusin", dismissOutside);
    };
  }, [modelsOpen]);
  const clearRecovery = useRef<((includePrevious?: boolean) => void) | null>(null);
  const draftExit = useGuestDraftExit({
    dirty: Boolean(prompt.trim() || quickTopic.trim() || hasManualEdits || format || languageChoice || references.length || preparing || quickResult),
    heading, guardDocument: true, onDiscard: () => clearRecovery.current?.(),
    description: "Your release prompt, copy, and attached files will be lost if you leave.",
  });

  function newReleaseFromShortcut() {
    if (!ready || busy.current || reading.current || quickPending) return false;
    cancelSendIntent();
    if (!draftExit.guardAction(startNewRelease)) startNewRelease();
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
      if (items.length) acceptedRing.play();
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

  function moveToStage(next: ManualStage, focus = true) {
    if (!ready || next === stage || (next === "review" && (!hasOpenedCopy || quickPending || (showGeneration && !quickResult))) ||
      busy.current || reading.current) return;
    clearModelNotice();
    setModelsOpen(false);
    if (next !== "brief") quickClearCredential();
    setError("");
    focusStep.current = focus;
    if (next === "copy") setHasOpenedCopy(true);
    openStage(next);
  }

  function toggleModelPicker() {
    if (!ready || busy.current || reading.current || quickPending) return;
    clearModelNotice();
    setModelsOpen(open => !open);
  }

  function closeModelPicker() {
    setModelsOpen(false);
    modelTrigger.current?.focus({ preventScroll: true });
  }

  function chooseBriefModel(selection: NamedProviderSelection) {
    if (!modelsOpen || quickPending || busy.current || reading.current || quickAccess.state !== "ready" || quickAccessExpired ||
      !quickAccess.selections.some(entry => entry.provider === selection.provider && entry.model === selection.model)) return;
    clearModelNotice();
    cancelSendIntent();
    quickChoose({ providerId: selection.provider, modelId: selection.model });
    setModelsOpen(false);
    briefInput.current?.focus({ preventScroll: true });
  }

  function usePrivateBrief() {
    if (!modelsOpen || quickPending || busy.current || reading.current) return;
    cancelSendIntent();
    quickChoose(null);
    setModelsOpen(false);
    briefInput.current?.focus({ preventScroll: true });
  }

  function checkBriefModelAccess() {
    if (!ready || !mayCheckAccess || !modelsOpen || quickAccess.state === "checking" ||
      busy.current || reading.current || quickPending) return;
    clearModelNotice();
    quickCheckAccess();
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
    cancelSendIntent();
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
  const selectedModelLabel = getProviderCapability(quickDestination)?.displayName;
  const activeNotice = !quickSelected && modelNotice?.access === quickAccess ? modelNotice.text : "";
  const publicLanguage = requestedOutputLanguage(quickTopic);
  const publicInput = byokPublicInput.safeParse({ topic: quickTopic, language: publicLanguage });
  const cues = writingForModel ? [
    { id: "brief", name: "Brief", text: briefReferenceExcerpt(prompt) },
    ...references.map(item => {
      const source = item.prepared;
      if ("artwork" in source) return { id: item.id, name: item.name,
        text: briefImageColorCue(source.artwork.palette.map(color => color.hex)) };
      const first = source.spans[0];
      return { id: item.id, name: item.name, text: first ?
        briefReferenceExcerpt(source.text.slice(first.start, first.end)) : null };
    }),
  ].filter(item => item.text) : [];
  const invalidPublicPrompt = writingForModel && Boolean(quickTopic.trim()) && !publicInput.success;
  const sendDisabled = !ready || preparing || quickPending || quickRefreshingAccess || saving ||
    (writingForModel && (!quickSelected || quickPickerRefreshRequired || !publicInput.success));
  const sendLabel = writingForModel ? "Send to " + quickProviderName + " and generate" :
    quickResult ? "Review generated kit" : "Generate release kit";
  const compactResultShortcut = Boolean(quickResult && !writingForModel && stage !== "brief");

  function openGeneratedCopy() {
    setShowGeneration(true);
    setHasOpenedCopy(true);
    if (stage === "copy") requestAnimationFrame(() => heading.current?.focus());
    else {
      focusStep.current = true;
      openStage("copy");
    }
  }

  function openManualCopy() {
    setShowGeneration(false);
    setHasOpenedCopy(true);
    if (stage === "copy") requestAnimationFrame(() => heading.current?.focus());
    else {
      focusStep.current = true;
      openStage("copy");
    }
  }

  function generateOrNotify() {
    if (sendDisabled || busy.current || reading.current) return;
    setModelsOpen(false);
    if (!quickSelected) {
      if (quickResult) { openGeneratedCopy(); return; }
      const message = hasVerifiedModels ? "Choose a model first." :
        quickAccess.state === "checking" ? "Checking model access…" :
        quickAccess.state === "sign-in" ? "Sign in to check model access." :
        quickAccess.state === "unchecked" && mayCheckAccess ? "Open Choose model to see what’s available." :
        quickAccess.state === "ready" ? "No models are ready for this account." :
        quickAccess.state === "spent" ? "Generation isn’t available for this account right now." :
        "No models available here.";
      showModelNotice(message);
      if (hasVerifiedModels || (mayCheckAccess && quickAccess.state === "unchecked")) {
        modelTrigger.current?.focus();
        setModelsOpen(true);
      }
      return;
    }
    if (!publicInput.success) return;
    clearModelNotice();
    const intent = sendIntent.current;
    void quickSendFromStudio(publicInput.data, quickSelected, openGeneratedCopy, () =>
      sendIntent.current === intent && Boolean(briefInput.current?.isConnected));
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

  // Only prepared pixels reach the visible preview. Neither previewing nor
  // switching its artwork changes what the existing save and send paths use.
  const reviewArtwork = stage === "review" && primaryImage
    ? <ReferenceStill blob={primaryImage.prepared.resized} /> : undefined;

  const manualSave = (
    <div className={styles.manual}>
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

  return (
    <div className={styles.surface} data-brief-stage={stage}>
      <StudioFrame compact surface="new" headingRef={heading} recentDrafts={<StudioRecentDrafts />}
        onNewReleaseShortcut={newReleaseFromShortcut}
        canvasBackdrop={<BriefExactBackdrop intensity={stage !== "brief" ? "work" : prompt || quickTopic || references.length ? "writing" : "idle"} />}
        beforeIntro={
          <ol className={styles.steps} data-stage={stage} aria-label="Release progress" role="list">
            {manualSteps.map(([step, number, label]) => (
              <li key={step} aria-current={stage === step ? "step" : undefined}>
                <button type="button" className={styles.manualStep} tabIndex={stage === step ? -1 : undefined}
                  aria-description={step === "copy" && stage === "brief" && !showGeneration ? "Write your own release copy without a model"
                    : step === "review" && !hasOpenedCopy ? "Open Titles & copy first" : undefined}
                  disabled={!ready || saving || preparing ||
                    (step === "review" && (!hasOpenedCopy || quickPending || (showGeneration && !quickResult)))}
                  onClick={() => moveToStage(step)}>
                  <span className={styles.stepNumber} aria-hidden="true">{number}</span>
                  <span className={styles.stepLabel}>{label}</span>
                </button>
              </li>
            ))}
          </ol>
        }
        title={stage === "brief" ? "What are you releasing?" : stage === "copy" ? "Titles & copy" : "Review & export"}
        onSignOutConfirmed={() => { cancelSendIntent(); clearRecovery.current?.(true); draftExit.allowExit(); }}
        onProjectExit={(event, href) => {
          if (busy.current || quickPending) event.preventDefault();
          else { cancelSendIntent(); draftExit.guardExit(event, href); }
        }}>
        {draftExit.prompt}
        <div className={styles.continuousFlow} data-stage={stage}>
          <div ref={workTray} className={styles.workPane} data-studio-tray="work" hidden={stage === "brief"}>
            {showGeneration && quickPending && <section className={styles.requestState} data-request-state="pending" aria-label="Generation status">
              <p className={styles.requestLead} role="status">Waiting for {quickProviderName}…</p>
              {quickResult && <p className={styles.requestNote}>Your previous copy stays visible until a replacement succeeds.</p>}
              <button type="button" className={styles.quiet} onClick={quickStopWaiting}>Stop waiting</button>
            </section>}
            {showGeneration && quickProblem && stage !== "brief" && <section className={styles.requestState} aria-label="Generation problem">
              <p className="guest-error" role="alert">{quickProblem}</p>
              <p className={styles.muted}>Your brief and files are still here. Check model access before sending again.</p>
              <div className={styles.stageActions}>
                <button type="button" className={styles.quiet} onClick={() => moveToStage("brief")}>Review Brief to retry</button>
                {(!quickResult || hasManualEdits) && <button type="button" className={styles.quiet} onClick={openManualCopy}>
                  {hasManualEdits ? "Back to titles & copy" : "Write manually"}
                </button>}
              </div>
            </section>}
            {quickResult && <fieldset className={styles.generatedPane} hidden={!showGeneration} disabled={quickPending}>
              <AccountQuickReview key={quickResult.requestId + ":" + quickResult.kit.id} kit={quickResult.kit} inline={{
                stage: stage === "review" ? "review" : "copy",
                onStageChange: moveToStage,
                onTitleSummary: setGeneratedTitle, onCopyChange: setGeneratedCopy,
                artwork: showGeneration ? reviewArtwork : undefined,
              }} />
              {hasManualEdits && !quickProblem && <button className="guest-quiet" type="button" onClick={openManualCopy}>
                Back to titles &amp; copy
              </button>}
              {stage === "review" && <p><Link className="guest-text-link" href="/studio" prefetch={false} target="_blank" rel="noopener noreferrer">
                Start another release (opens in a new tab)
              </Link></p>}
            </fieldset>}
            {!showGeneration && stage !== "brief" && <>
              {quickResult && <button type="button" className={styles.quiet} onClick={openGeneratedCopy}>Show generated kit</button>}
              <BriefManualStage stage={stage} copy={manualCopy} artwork={reviewArtwork} saveOptions={manualSave}
                saveAction={<button type="button" className="studio-primary" onClick={() => void saveLocal()} disabled={saving || preparing}>
                  {saving ? "Saving draft…" : "Save draft on this device"}
                </button>}
                onFieldChange={(field, value) => setManualCopy(current => ({ ...current, [field]: value }))}
                onReview={() => moveToStage("review")} onEdit={() => moveToStage("copy")} />
            </>}
          </div>
          <div ref={briefTray} className={styles.briefPane} data-studio-tray="brief">
            {stage !== "brief" && <p className={styles.flowLabel}>{writingForModel ? "Brief" : "Brief · Private to this device"}</p>}
        <p className={activeNotice ? styles.modelNotice : "sr-only"} role="status" aria-atomic="true">
          {activeNotice}
        </p>

        <section className={styles.composer}
          aria-labelledby="studio-brief-title">
          <BriefExactOutline focus={shaderFocus} pending={quickPending} onFocusEnd={setShaderFocus} />
          <h2 id="studio-brief-title" className="sr-only">Release brief</h2>
          <div className={styles.writing}>
            <label className="sr-only" htmlFor="release-prompt">{writingForModel ? "Public topic" : "Release prompt"}</label>
            <textarea id="release-prompt" ref={briefInput} rows={1} dir="auto" value={editorValue} autoComplete="off"
              maxLength={writingForModel ? byokTopicLength : promptLimit}
              enterKeyHint={writingForModel ? "send" : undefined}
              readOnly={!ready || quickPending} aria-invalid={invalidPublicPrompt || undefined}
              aria-describedby={writingForModel ? "studio-prompt-guidance studio-public-disclosure" : "studio-prompt-guidance"}
              onFocus={showBriefFocus} onBlur={() => setShaderFocus(false)}
              onChange={event => {
                if (writingForModel) {
                  cancelSendIntent();
                  quickSetTopic(event.currentTarget.value);
                  quickSetProblem("");
                }
                else { setPrompt(event.currentTarget.value); setError(""); }
              }}
              onKeyDown={event => {
                if (!writingForModel || event.key !== "Enter" || event.shiftKey || event.ctrlKey || event.altKey || event.metaKey ||
                    event.nativeEvent.isComposing || event.nativeEvent.keyCode === 229) return;
                event.preventDefault();
                if (event.repeat || sendDisabled || !quickSelected || quickAccess.state !== "ready" || (!ordinaryByok && quickAccessExpired) ||
                    !quickAccess.selections.some(entry => entry.provider === quickSelected.provider && entry.model === quickSelected.model)) return;
                generateOrNotify();
              }}
              placeholder={writingForModel ? "Write the public topic to send…" : "Describe your release…"} />
            <p className={invalidPublicPrompt ? styles.publicGuidance : "sr-only"} id="studio-prompt-guidance">
              {writingForModel ? "One line, up to " + byokTopicLength + " characters. Leave out links and keys." :
                "Your brief and files stay on this device."}
            </p>
            {writingForModel && <p className={styles.disclosure} id="studio-public-disclosure">
              Public topic goes to {quickProviderName} for {publicLanguage === "hi" ? "Hindi" : "English"} output.
              {" "}Only this topic and language are shared. Files stay local. Provider terms and costs apply.
              {" "}{ordinaryByok ? "Check usage after failed requests." : "Failed attempts count."}
              {" "}Enter sends. Keep the topic on one line.
            </p>}
          </div>
          {!ordinaryByok && writingForModel && !quickPending && <div className={styles.publicCredential}>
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
          </div>}
          <div className={styles.toolbar} data-compact-result={compactResultShortcut ? "" : undefined} onKeyDown={event => {
            if (event.key !== "Escape" || !modelsOpen || !(event.target instanceof HTMLElement)) return;
            if (event.target !== modelTrigger.current &&
                !event.target.closest("#" + modelPickerId)) return;
            event.preventDefault();
            event.stopPropagation();
            closeModelPicker();
          }}>
            <div className={styles.generationControls}>
              <button ref={modelTrigger} type="button" className={styles.modelButton} aria-expanded={modelsOpen}
                aria-controls={modelPickerId} aria-label={selectedModelLabel ? `Choose model, selected ${selectedModelLabel}` : undefined}
                disabled={!ready || preparing || quickPending || saving} onClick={toggleModelPicker}>
                <span>{selectedModelLabel ?? "Choose model"}</span>
                <svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true" fill="none" stroke="currentColor"
                  strokeWidth="1.4" strokeLinecap="round"><path d="m4.5 6.5 3.5 3.5 3.5-3.5" /></svg>
              </button>
            </div>
            <BriefModelPicker open={modelsOpen} onSelect={chooseBriefModel} {...(quickDestination ? { selection: quickDestination } : {})}
              verifiedRoutes={quickAccess.state === "ready" ? quickAccess.selections : []}
              state={quickAccess.state} theme={quickScheme} disabled={quickPending || saving || preparing}
              ordinaryAccess={ordinaryByok} accessMessage={quickModels.message}
              canRetryAccess={quickCanRetry} accessExpired={quickAccessExpired}
              checkStatus={quickCheckStatus} coolingDown={quickCoolingDown} readinessIssues={quickReadinessIssues}
              onSettingsNavigate={event => {
                if (busy.current || quickPending) { event.preventDefault(); return; }
                modelTrigger.current?.focus();
                cancelSendIntent();
                draftExit.guardExit(event, "/settings");
              }}
              onPrivateBrief={usePrivateBrief} onCheckAccess={mayCheckAccess ? checkBriefModelAccess : undefined}
              onOpenAccess={mayCheckAccess ? quickCheckOnOpen : undefined} onInvalidateAccess={quickInvalidateAccess} />
            <button type="button" className={styles.generate}
              disabled={sendDisabled}
              aria-label={sendLabel} title={sendLabel}
              aria-describedby={writingForModel ? "studio-public-disclosure" : undefined}
              onClick={generateOrNotify}>
              {compactResultShortcut && <span>Generated kit</span>}
              {!compactResultShortcut && <svg viewBox="0 0 24 24" width="21" height="21" aria-hidden="true" fill="none" stroke="currentColor"
                strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M12 19V5m-5.5 5.5L12 5l5.5 5.5" /></svg>}
            </button>
            <p className={quickRefreshingAccess ? styles.inlineFeedback : "sr-only"} role="status" aria-live="polite">
              {quickRefreshingAccess ? `Rechecking access to ${quickProviderName}…` : ""}
            </p>
            {stage === "brief" && quickPending && <div className={styles.inlineFeedback}>
              <p role="status" className={styles.muted}>Waiting for {quickProviderName}…</p>
              <button type="button" className={styles.quiet} onClick={quickStopWaiting}>Stop waiting</button>
            </div>}
            {quickProblem && (stage === "brief" || (!showGeneration && writingForModel)) &&
              <p className={"guest-error " + styles.inlineFeedback} role="alert">{quickProblem}</p>}
          </div>
        </section>

        {writingForModel && cues.length > 0 && <details className={styles.contextTools}>
          <summary>Choose details to add to the public topic</summary>
          <p>Review these short excerpts and colors. Adding text only edits the topic. Remove anything private before sending.</p>
          {cues.map(({ id, name, text }) => {
            if (!text) return null;
            const next = quickTopic.trim() ? appendBriefPublicCue(quickTopic, text) : { ok: true as const, topic: text };
            return <div key={id}>
              <bdi>{name}</bdi><p dir="auto">{text}</p>
              <button type="button" disabled={!next.ok || quickPending || quickRefreshingAccess} onClick={() => {
                if (!next.ok) return;
                cancelSendIntent();
                quickSetTopic(next.topic);
                quickSetProblem("");
                briefInput.current?.focus();
              }}>{next.ok ? "Add to topic" : next.reason === "duplicate" ? "Already included" :
                next.reason === "length" ? "Shorten the topic first" : "Check the topic first"}</button>
            </div>;
          })}
        </details>}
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
          <button ref={attach} type="button" className={styles.attachmentButton + " " + studioReferenceFeedbackTarget}
            onClick={() => fileInput.current?.click()} disabled={!ready || preparing} aria-describedby="studio-reference-help">
            Attach files
            <AcceptedReferenceRing revision={acceptedRing.revision} />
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
        <div className={styles.contextTools}>
          {stage === "brief" && !quickPending && <button type="button" onClick={openManualCopy} disabled={!ready || saving || preparing}>
            {hasManualEdits ? "Return to manual copy" : "Write without AI"}
          </button>}
          <details>
            <summary>Draft recovery</summary>
            <StudioRecovery ref={clearRecovery} blocked={saving || preparing || quickPending || references.length > 0}
              value={{ brief: prompt, name: manualTitle, topic: quickTopic, manual: manualCopy, generated: generatedCopy }}
              onRestore={data => {
                cancelSendIntent();
                setPrompt(data.brief);
                setManualTitle(data.name);
                quickSetTopic(data.topic);
                setManualCopy(data.manual);
                setGeneratedCopy(data.generated);
                briefInput.current?.focus();
              }} />
            {!quickResult && generatedCopy && <button type="button" disabled={hasManualEdits} onClick={() => {
              setManualCopy(generatedCopy);
              openManualCopy();
            }}>Use recovered generated copy</button>}
          </details>
        </div>
          </div>
          {stage === "review" && <section ref={titlesTray} className={styles.flowSummary} data-studio-tray="titles" aria-label="Copy summary">
            <h2>Titles &amp; copy</h2>
            <p className={styles.flowLabel}>Selected title</p>
            <p dir="auto">{(showGeneration ? generatedTitle : manualCopy.title).trim() || "No title selected yet."}</p>
          </section>}
        </div>

      </StudioFrame>
    </div>
  );
}
