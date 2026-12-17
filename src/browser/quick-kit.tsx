"use client";

import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { GuestEditorialKit } from "@/browser/editorial-kit";
import { getGuestProject, getGuestSampleWorkspace, guestStorageMessage, saveGuestQuickKit, type PreviousGuestKit } from "@/browser/guest-project-store";
import { GuestPreviousKitReview } from "@/browser/guest-previous-kit-review";
import { releaseLanguage } from "@/browser/guest-release-language";
import { useLocalQuickRecovery } from "@/browser/quick-recovery";
import type { GuestProject } from "@/services/guest-project";
import { sampleLanguageInput, sampleLanguageName } from "@/services/generation/sample-language";
import { readQuickFixture, type QuickKit, type QuickProject, type QuickSave } from "@/services/generation/quick";

export type GuestKitStep = Readonly<{
  revision: string;
  status: "loading" | "unavailable" | "build" | "review";
}>;

type GuestQuickKitProps = Readonly<{
  project: GuestProject;
  onStepChange?: (step: GuestKitStep) => void;
}>;

export function GuestQuickKit(props: GuestQuickKitProps) {
  const { project } = props;
  return <StoredQuickKit key={project.id + ":" + project.revision} {...props} />;
}

function StoredQuickKit({ project, onStepChange }: GuestQuickKitProps) {
  const input: QuickProject = {
    id: project.id, inputRevision: project.revision, guestId: project.owner.id,
    topic: project.topic, type: project.type, language: project.language,
    createdAt: project.createdAt, updatedAt: project.updatedAt,
  };
  const [loaded, setLoaded] = useState<
    { state: "loading" } | { state: "blocked"; message: string } |
    { state: "ready"; kit: QuickKit | null; previous: PreviousGuestKit | null }
  >({ state: "loading" });

  const [readAttempt, setReadAttempt] = useState(0);
  const mounted = useRef(false);
  useEffect(() => {
    let current = true;
    mounted.current = true;
    getGuestSampleWorkspace(project).then(
      workspace => {
        if (!current) return;
        setLoaded({ state: "ready", ...workspace });
        onStepChange?.({ revision: project.revision, status: workspace.kit ? "review" : "build" });
      },
      error => {
        if (!current) return;
        setLoaded({ state: "blocked", message: guestStorageMessage(error) });
        onStepChange?.({ revision: project.revision, status: "unavailable" });
      },
    );
    return () => {
      current = false;
      mounted.current = false;
    };
  }, [project, readAttempt, onStepChange]);

  function retryOpen() {
    setLoaded({ state: "loading" });
    onStepChange?.({ revision: project.revision, status: "loading" });
    setReadAttempt(attempt => attempt + 1);
  }

  async function save(result: QuickKit, reviewed: PreviousGuestKit["stamp"] | null): Promise<QuickSave> {
    const outcome = await saveGuestQuickKit(project, result, reviewed);
    if (outcome === "saved" && mounted.current) {
      setLoaded({ state: "ready", kit: result, previous: null });
      onStepChange?.({ revision: project.revision, status: "review" });
    }
    return outcome;
  }

  const savedKit = loaded.state === "ready" ? loaded.kit : null;
  return (
    <QuickKitPanel key={readAttempt}
      project={input} savedKit={savedKit} previous={loaded.state === "ready" ? loaded.previous : null}
      onSaveKit={save} storage={loaded.state} onRetryOpen={retryOpen}
      storageMessage={loaded.state === "blocked" ? loaded.message : ""} focusOnOpen={readAttempt > 0}
      editor={savedKit && <GuestEditorialKit key={savedKit.kit.id} project={project} kit={savedKit.kit} />}
    />
  );
}

type Props = Readonly<{
  project: QuickProject;
  savedKit: QuickKit | null;
  previous: PreviousGuestKit | null;
  storage: "loading" | "blocked" | "ready";
  storageMessage: string;
  focusOnOpen: boolean;
  onSaveKit: (kit: QuickKit, reviewed: PreviousGuestKit["stamp"] | null) => Promise<QuickSave>;
  onRetryOpen: () => void;
  editor: ReactNode;
}>;

async function readRevision(projectId: string, guestId: string | undefined) {
  const current = await getGuestProject(projectId);
  if (!current || !guestId || current.owner.id !== guestId) return undefined;
  return current.revision;
}

export function QuickKitPanel(props: Props) {
  // Isolate feedback on project/revision changes even when this panel remains mounted.
  return <QuickKitDraft key={props.project.id + ":" + props.project.inputRevision} {...props} />;
}

function QuickKitDraft({ project, savedKit, previous, onSaveKit, onRetryOpen, editor, storage, storageMessage, focusOnOpen }: Props) {
  const headingId = useId();
  const previousHint = headingId + "-previous";
  const heading = useRef<HTMLHeadingElement>(null);
  const [replace, setReplace] = useState(false);
  const saved = readQuickFixture(savedKit, project);
  const replacement = replace && previous ? previous.stamp : null;
  const recovery = useLocalQuickRecovery(project, kit => onSaveKit(kit, replacement), readRevision);
  const { state } = recovery;
  const pending = state.phase === "generating" || state.phase === "retrying" ||
    state.phase === "repairing" || state.phase === "persisting";
  const showCancel = pending && state.phase !== "persisting";
  const language = sampleLanguageInput.safeParse(project.language);
  const mayReplace = !previous || replacement !== null;
  const canGenerate = language.success && storage === "ready" && state.phase === "idle" && !saved && mayReplace;
  const canRetry = storage === "ready" && state.phase === "failed" && state.error.retryable && mayReplace;

  useEffect(() => {
    if (focusOnOpen && document.activeElement === document.body) heading.current?.focus();
  }, [focusOnOpen]);

  useEffect(() => {
    // When the build control disappears, leave focus at the start of the resulting kit.
    if (state.phase === "succeeded" && saved && document.activeElement === document.body) {
      heading.current?.focus();
    }
  }, [saved, state.phase]);

  const status =
    storage === "loading" ? "Checking for a saved sample…" :
    state.phase === "generating" ? "Preparing a local sample…" :
    state.phase === "retrying" ? "Retrying the local sample…" :
    state.phase === "repairing" ? "Repairing invalid sample structure…" :
    state.phase === "persisting" ? "Saving to this browser…" :
    state.phase === "succeeded" ? "Local sample saved to this browser." : "";

  return (
    <section id="release-kit" tabIndex={-1} aria-labelledby={headingId} className="guest-kit-workbench guest-workflow-target">
      <div className="guest-kit-top">
        <div className="min-w-0">
          <h2 id={headingId} ref={heading} tabIndex={-1}>{saved ? "Review your sample kit" : "Build a guest sample kit"}</h2>
          <p className="guest-kit-explainer">{saved ? "Edit the words and approve the revision before you copy or download." : releaseLanguage(project.type).angle}</p>
          <p className="guest-kit-source">
            Guest template{language.success && " · " + sampleLanguageName[language.data]} · No provider call
          </p>
          {!language.success && !saved && (
            <p role="alert" className="guest-error">This language has no local template. Start a new draft in English or Hindi.</p>
          )}
        </div>
        <div className="guest-kit-actions">
          {!saved && <button
            type="button"
            aria-disabled={!canGenerate}
            aria-describedby={previous ? previousHint : undefined}
            onClick={() => { if (canGenerate) void recovery.start(); }}
            className="studio-primary aria-disabled:opacity-60"
          >
            Build local sample
          </button>}
          {showCancel && (
            <button type="button" onClick={() => { recovery.cancel(); }} className="min-h-11 rounded-full border px-4 text-sm">
              Cancel sample
            </button>
          )}
          {canRetry && (
            <button type="button" onClick={() => { void recovery.retry(); }} className="min-h-11 rounded-full border px-4 text-sm">
              Retry locally
            </button>
          )}
        </div>
      </div>
      {previous && <GuestPreviousKitReview previous={previous} hintId={previousHint}
        confirmed={replace} onConfirm={setReplace} busy={pending} />}
      <p role="status" className={status ? "mt-4 text-sm" : "sr-only"}>{status}</p>
      {storage === "blocked" && (
        <div className="guest-kit-recovery">
          <p role="alert">{storageMessage}</p>
          <button type="button" className="guest-quiet" onClick={onRetryOpen}>Try opening the kit again</button>
        </div>
      )}
      {state.phase === "failed" && (
        <div className="guest-kit-recovery">
          <p role="alert">
            {state.error.message}
            <span className="mt-1 block [overflow-wrap:anywhere]">Request ID: {state.requestId}</span>
          </p>
          {state.error.code === "STALE_REVISION" &&
            <button type="button" className="guest-quiet" onClick={onRetryOpen}>Read the saved kit again</button>}
        </div>
      )}
      {saved && (
        <div id="review-release-kit" className="guest-workflow-target" role="group" aria-label="Review and export" tabIndex={-1}>
          {editor}
        </div>
      )}
    </section>
  );
}
