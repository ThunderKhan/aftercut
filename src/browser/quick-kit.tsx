"use client";

import { useEffect, useRef, useState } from "react";

import { GuestEditorialKit } from "@/browser/editorial-kit";
import { GuestManualRelease } from "@/browser/guest-manual-release";
import { getGuestReleaseWorkspace, guestStorageMessage } from "@/browser/guest-project-store";
import type { GuestProject } from "@/services/guest-project";

import type { GuestStage } from "./release-steps";
import styles from "./guest-project-workflow.module.css";

type Workspace = Awaited<ReturnType<typeof getGuestReleaseWorkspace>>;
type State =
  | { status: "loading" }
  | { status: "unavailable"; message: string; preserved: Workspace | null }
  | { status: "ready"; value: Workspace; revision: string };

type Props = {
  project: GuestProject;
  stage: GuestStage;
  setStage: (value: GuestStage) => void;
  onBusyChange: (busy: boolean) => void;
  onDirtyChange: (dirty: boolean) => void;
  onLegacyDirtyChange: (dirty: boolean) => void;
};

export function GuestReleaseWorkspace(props: Props) {
  return <ReleaseWorkspace key={props.project.id} {...props} />;
}

function ReleaseWorkspace({ project, stage, setStage, onBusyChange, onDirtyChange, onLegacyDirtyChange }: Props) {
  const [state, setState] = useState<State>({ status: "loading" });
  const [attempt, setAttempt] = useState(0);
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    let current = true;
    getGuestReleaseWorkspace(project).then(
      value => { if (current) setState({ status: "ready", value, revision: project.revision }); },
      error => {
        if (current) setState(previous => ({ status: "unavailable", message: guestStorageMessage(error),
          preserved: previous.status === "ready" ? previous.value : previous.status === "unavailable" ? previous.preserved : null }));
      },
    );
    return () => { current = false; };
  }, [project, attempt]);

  useEffect(() => {
    if (attempt && state.status !== "loading" && document.activeElement === document.body) heading.current?.focus();
  }, [attempt, state.status]);

  const workspace = state.status === "ready" ? state.value : state.status === "unavailable" ? state.preserved : null;
  const legacy = state.status === "ready" && state.revision === project.revision ? state.value : null;

  return (
    <section id="release-kit" className={styles.workbench} aria-labelledby="studio-release-copy" tabIndex={-1}>
      <h2 id="studio-release-copy" tabIndex={-1} ref={heading}>
        {stage === "review" ? "Review & export" : stage === "preview" ? "Preview" : "Release copy"}
      </h2>
      {state.status === "loading" && <p role="status" className={styles.note}>Opening saved copy…</p>}
      {state.status === "unavailable" && (
        <div className={styles.decision}>
          <p className="guest-error" role="alert">{state.message}</p>
          <button type="button" className="guest-quiet" onClick={() => {
            if (!state.preserved) setState({ status: "loading" });
            setAttempt(value => value + 1);
          }}>Try opening saved copy again</button>
        </div>
      )}
      {workspace && <GuestManualRelease project={project} initial={workspace.manual} onDirtyChange={onDirtyChange}
        stage={stage} setStage={setStage} onBusyChange={onBusyChange} />}
      {legacy && (legacy.kit || legacy.previous) && (
        <details hidden={stage !== "copy"} className={styles.legacy}>
          <summary>Previously saved template</summary>
          {legacy.kit ? <>
            <p className={styles.note}>This sample was created by the old local template flow. It has no provider output and stays separate from your authored copy.</p>
            <GuestEditorialKit key={legacy.kit.kit.id} project={project} kit={legacy.kit.kit} onDirtyChange={onLegacyDirtyChange} />
          </> : legacy.previous && <>
            <p className={styles.note}>The brief changed after this sample was saved. These words stay readable, but its approval and export no longer apply.</p>
            <dl className={styles.previous}>
              <div><dt>Selected title</dt><dd dir="auto">{legacy.previous.titles[legacy.previous.selectedTitle] || "Empty"}</dd></div>
              <div><dt>Description</dt><dd dir="auto">{legacy.previous.description || "Empty"}</dd></div>
              <div><dt>Hashtags</dt><dd dir="auto">{legacy.previous.hashtags || "None"}</dd></div>
              <div><dt>YouTube tags</dt><dd dir="auto">{legacy.previous.tags || "None"}</dd></div>
            </dl>
            <details className={styles.legacy}>
              <summary>Other saved title choices</summary>
              <dl className={styles.previous}>
                {Object.entries(legacy.previous.titles).filter(([strategy]) => strategy !== legacy.previous?.selectedTitle).map(([strategy, title]) => (
                  <div key={strategy}><dt>{strategy}</dt><dd dir="auto">{title || "Empty"}</dd></div>
                ))}
              </dl>
            </details>
          </>}
        </details>
      )}
    </section>
  );
}
