"use client";

import { useEffect, useId, useRef, useState } from "react";
import { getGuestQuickKit, saveGuestQuickKit } from "@/browser/guest-project-store";
import type { GuestProject } from "@/services/guest-project";
import { readQuickFixture, runQuickFixture, type QuickKit, type QuickProject, type QuickSave } from "@/services/generation/quick";

export function GuestQuickKit({ project }: { project: GuestProject }) {
  return <StoredQuickKit key={project.id + ":" + project.revision} project={project} />;
}

function StoredQuickKit({ project }: { project: GuestProject }) {
  const input: QuickProject = {
    id: project.id, inputRevision: project.revision, guestId: project.owner.id,
    topic: project.topic, type: project.type, createdAt: project.createdAt, updatedAt: project.updatedAt,
  };
  const [loaded, setLoaded] = useState<{ state: "loading" | "blocked" } | { state: "ready"; kit: QuickKit | null }>({ state: "loading" });

  useEffect(() => {
    let current = true;
    getGuestQuickKit(project).then(
      kit => { if (current) setLoaded({ state: "ready", kit }); },
      () => { if (current) setLoaded({ state: "blocked" }); },
    );
    return () => { current = false; };
  }, [project]);

  async function save(result: QuickKit): Promise<QuickSave> {
    const outcome = await saveGuestQuickKit(project, result);
    if (outcome === "saved") setLoaded({ state: "ready", kit: result });
    return outcome;
  }

  return <QuickKitPanel project={input} savedKit={loaded.state === "ready" ? loaded.kit : null} onSaveKit={save} storage={loaded.state} />;
}

type Props = Readonly<{
  project: QuickProject;
  savedKit: QuickKit | null;
  storage?: "loading" | "blocked" | "ready";
  onSaveKit: (kit: QuickKit) => Promise<QuickSave>;
}>;

type Feedback = { phase: "generating" | "saving" | "saved" } |
  { phase: "error"; message: string; requestId?: string } |
  null;

export function QuickKitPanel(props: Props) {
  // Isolate feedback on project/revision changes even when this panel remains mounted.
  return <QuickKitDraft key={props.project.id + ":" + props.project.inputRevision} {...props} />;
}

function QuickKitDraft({ project, savedKit, onSaveKit, storage = "ready" }: Props) {
  const headingId = useId();
  const isRunning = useRef(false);
  const [feedback, setFeedback] = useState<Feedback>(null);
  const saved = readQuickFixture(savedKit, project);
  const pending = feedback?.phase === "generating" || feedback?.phase === "saving";

  async function generate() {
    if (isRunning.current || storage !== "ready") return;
    isRunning.current = true;
    setFeedback({ phase: "generating" });
    try {
      const result = await runQuickFixture(project);
      if (!result.ok) {
        setFeedback({ phase: "error", message: result.message, requestId: result.requestId });
        return;
      }
      setFeedback({ phase: "saving" });
      switch (await onSaveKit(result)) {
        case "saved":
          setFeedback({ phase: "saved" });
          break;
        case "stale":
          setFeedback({ phase: "error", message: "The draft changed. Reopen the project before generating another sample.", requestId: result.requestId });
          break;
        case "unavailable":
          setFeedback({ phase: "error", message: "Could not save this sample to your browser. Your saved draft was not replaced.", requestId: result.requestId });
          break;
      }
    } catch {
      setFeedback({ phase: "error", message: "Could not prepare or save a local sample." });
    } finally {
      isRunning.current = false;
    }
  }

  return (
    <section aria-labelledby={headingId} className="min-w-0 rounded-2xl border border-current/20 p-4 text-left sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0">
          <h2 id={headingId} className="text-xl font-semibold tracking-tight">Quick kit</h2>
          <p className="mt-1 text-sm">Local sample · Aftercut templates v1</p>
          <p className="mt-2 max-w-prose text-sm">Preview the release kit layout using your topic. Nothing is sent to an AI provider.</p>
        </div>
        <button
          type="button"
          aria-disabled={pending || storage !== "ready"}
          onClick={generate}
          className="min-h-11 rounded-full bg-[#ec4e02] px-4 text-sm font-semibold text-[#0e0e0f] aria-disabled:cursor-wait"
        >
          {saved ? "Generate new local sample" : "Generate local sample"}
        </button>
      </div>
      <p role="status" className={storage === "loading" || (feedback && feedback.phase !== "error") ? "mt-4 text-sm" : "sr-only"}>
        {storage === "loading" && "Checking for a saved sample…"}
        {feedback?.phase === "generating" && "Preparing a local sample…"}
        {feedback?.phase === "saving" && "Saving to this browser…"}
        {feedback?.phase === "saved" && "Local sample saved to this browser."}
      </p>
      {storage === "blocked" && <p role="alert" className="mt-4 text-sm">Could not reopen the local sample. Check browser storage and reopen the project.</p>}
      {feedback?.phase === "error" && (
        <p role="alert" className="mt-4 rounded-lg border border-current/30 p-3 text-sm">
          {feedback.message}
          {feedback.requestId && <span className="mt-1 block [overflow-wrap:anywhere]">Request ID: {feedback.requestId}</span>}
        </p>
      )}
      {saved && <KitPreview result={saved} />}
    </section>
  );
}

function KitPreview({ result: { kit } }: { result: QuickKit }) {
  return (
    <div className="mt-6 space-y-6 border-t border-current/20 pt-5 [overflow-wrap:anywhere]">
      <div>
        <h3 className="text-base font-semibold">Title options</h3>
        <ol className="mt-3 grid gap-3 sm:grid-cols-2">
          {kit.titles.map(title => (
            <li key={title.strategy} className="min-w-0 rounded-lg border border-current/20 p-3">
              <p className="text-xs font-medium capitalize">{title.strategy}</p>
              <p className="mt-1 font-semibold">{title.text}</p>
              <p className="mt-1 text-sm">{title.rationale}</p>
            </li>
          ))}
        </ol>
      </div>
      <div>
        <h3 className="text-base font-semibold">Description</h3>
        {kit.descriptionDoc.content.map((paragraph, index) => (
          <p key={index} className="mt-2 text-sm">{paragraph.content.map(node => node.text).join("")}</p>
        ))}
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <MetadataList label="Hashtags" values={kit.hashtags} />
        <MetadataList label="YouTube tags" values={kit.tags} />
      </div>
      <p className="text-sm">Sample only. Review the copy and add verified details before publishing.</p>
    </div>
  );
}

function MetadataList({ label, values }: { label: string; values: string[] }) {
  return (
    <div className="min-w-0">
      <h3 className="text-base font-semibold">{label}</h3>
      <ul className="mt-2 flex flex-wrap gap-2">
        {values.map(value => <li key={value} className="rounded-full border border-current/20 px-2 py-1 text-sm">{value}</li>)}
      </ul>
    </div>
  );
}
