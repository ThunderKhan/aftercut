"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";

import { StudioFrame } from "@/app/studio/studio-frame";
import { GuestArtworkPanel } from "@/browser/guest-artwork-panel";
import { GuestContextEditor } from "@/browser/guest-context-editor";
import { GuestEvidenceLens } from "@/browser/guest-evidence-lens";
import { attachGuestTextSource, getGuestProject, guestStorageMessage, removeGuestTextSource, saveGuestReleaseContext } from "@/browser/guest-project-store";
import { GuestTextSources } from "@/browser/guest-text-sources";
import { GuestReleaseWorkspace } from "@/browser/quick-kit";
import { releaseLanguage } from "@/browser/guest-release-language";
import type { GuestProject } from "@/services/guest-project";

import { ReleaseSteps, type GuestStage } from "./release-steps";
import styles from "./guest-project-workflow.module.css";

type Outcome =
  | { kind: "loading" }
  | { kind: "error"; message: string }
  | { kind: "loaded"; project: GuestProject | null };

export function GuestProjectView({ id, initialStage }: { id: string; initialStage: GuestStage }) {
  const [stage, setStage] = useState(initialStage);
  const [busy, setBusy] = useState(false);
  const router = useRouter();
  const [outcome, setOutcome] = useState<Outcome>({ kind: "loading" });
  const [attempt, setAttempt] = useState(0);
  const heading = useRef<HTMLHeadingElement>(null);
  const privateInputs = useRef<HTMLDetailsElement>(null);
  const exitDialog = useRef<HTMLDialogElement>(null);
  const keepEditing = useRef<HTMLButtonElement>(null);
  const previousFocus = useRef<HTMLElement | null>(null);
  const [inputNotice, setInputNotice] = useState("");
  const [manualDirty, setManualDirty] = useState(false);
  const [legacyDirty, setLegacyDirty] = useState(false);
  const draftDirty = manualDirty || legacyDirty;
  const project = outcome.kind === "loaded" ? outcome.project : null;
  const projectId = project?.id;

  useEffect(() => {
    let current = true;
    getGuestProject(id).then(
      (project) => { if (current) setOutcome({ kind: "loaded", project }); },
      (error: unknown) => { if (current) setOutcome({ kind: "error", message: guestStorageMessage(error) }); },
    );
    return () => { current = false; };
  }, [id, attempt]);

  useEffect(() => {
    // Name the destination after navigation without stealing focus from a person already using the page.
    if (projectId && document.activeElement === document.body) heading.current?.focus();
  }, [projectId]);

  useEffect(() => {
    if (stage === "brief" && privateInputs.current) privateInputs.current.open = true;
  }, [stage, projectId]);

  function navigate(value: GuestStage) {
    if (busy) return;
    setStage(value);
    requestAnimationFrame(() => document.getElementById(value === "brief" ? "studio-private-inputs" : "studio-release-copy")?.focus());
  }

  if (!project) {
    return (
      <StudioFrame title="Release project" lead="Drafts are stored in this browser." actionHref="/studio" actionLabel="All projects" compact>
        {outcome.kind === "loading" ? (
          <p className="guest-message" role="status">Opening this browser’s draft…</p>
        ) : outcome.kind === "error" ? (
          <div className="guest-feedback">
            <p className="guest-error" role="alert">{outcome.message}</p>
            <button className="guest-quiet" type="button" onClick={() => {
              setOutcome({ kind: "loading" }); setAttempt((value) => value + 1);
            }}>Try again</button>
          </div>
        ) : (
          <section className="guest-empty" aria-labelledby="guest-missing-title">
            <h2 id="guest-missing-title">Draft not found</h2>
            <p>Use the browser where you created it, or head back to your projects.</p>
            <Link href="/studio" className="studio-primary">Back to projects</Link>
          </section>
        )}
      </StudioFrame>
    );
  }

  function applyInputChange(updated: GuestProject) {
    if (updated.revision !== project?.revision) {
      setInputNotice("Private inputs saved to this browser.");
    }
    setOutcome({ kind: "loaded", project: updated });
  }

  function protectProjectExit(event: { preventDefault: () => void }) {
    const dialog = exitDialog.current;
    if (!draftDirty || !dialog) return;
    event.preventDefault();
    if (dialog.open) return;
    const active = document.activeElement;
    previousFocus.current = active instanceof HTMLElement && active !== document.body ? active : null;
    dialog.returnValue = "";
    dialog.showModal();
    keepEditing.current?.focus();
  }

  function returnFromExit(dialog: HTMLDialogElement) {
    const active = previousFocus.current;
    previousFocus.current = null;
    if (dialog.returnValue !== "discard") {
      if (active?.isConnected) active.focus();
      // The mobile navigation can collapse while this dialog is open.
      if (document.activeElement !== active) heading.current?.focus();
    }
  }

  return (
    <StudioFrame title={project.topic} lead={releaseLanguage(project.type).desk}
      actionHref="/studio" actionLabel="All projects" compact headingRef={heading} onProjectExit={protectProjectExit}>
      <dialog ref={exitDialog} className="guest-dialog" aria-labelledby="guest-exit-title" aria-describedby="guest-exit-help"
        onClose={event => returnFromExit(event.currentTarget)}>
        <h2 id="guest-exit-title">Leave without saving?</h2>
        <p id="guest-exit-help" className="guest-detail-meta">Your unsaved release copy will be lost. Keep editing to save your draft before leaving.</p>
        <div className="guest-actions">
          <button ref={keepEditing} type="button" className="studio-primary" onClick={() => exitDialog.current?.close()}>Keep editing</button>
          <button type="button" className="guest-quiet guest-delete-trigger" onClick={() => {
            exitDialog.current?.close("discard");
            router.push("/studio");
          }}>Discard and leave</button>
        </div>
      </dialog>
      <ReleaseSteps steps={["brief", "copy", "preview", "review"]} current={stage} onChange={navigate} disabled={busy} />
      <p role="status" className={inputNotice && stage === "brief" ? "guest-message" : "sr-only"}>{stage === "brief" && inputNotice}</p>
      <div hidden={stage === "brief"}>
        <GuestReleaseWorkspace project={project} stage={stage} setStage={setStage} onBusyChange={setBusy}
          onDirtyChange={setManualDirty} onLegacyDirtyChange={setLegacyDirty} />
      </div>
      <section hidden={stage !== "brief"} aria-label="Brief and artwork">
        <div className={styles.projectGrid}>
          <div className={styles.main}>
            <details ref={privateInputs} className="guest-context studio-brief">
              <summary id="studio-private-inputs" className="guest-workflow-target">
                <strong>Private release inputs</strong>
              </summary>
              <p className="guest-context-note">
                Notes and artwork stay in this browser. Saving changes keeps your copy and requires a new review before export.
              </p>
              {draftDirty && <p className="guest-context-note">Save your unsaved release copy before changing the brief.</p>}
              <fieldset className={styles.inputs} disabled={draftDirty || busy}>
                <legend className="sr-only">Edit private release inputs</legend>
                <GuestContextEditor
                  key={"context:" + project.id}
                  initial={project.releaseContext}
                  save={async (draft) => {
                    setBusy(true);
                    try {
                      const updated = await saveGuestReleaseContext(project, draft);
                      applyInputChange(updated);
                      return updated.releaseContext ? { ok: true, value: updated.releaseContext } : { ok: true };
                    } catch (error) {
                      return { ok: false, message: guestStorageMessage(error) };
                    } finally {
                      setBusy(false);
                    }
                  }}
                />
                <GuestTextSources
                  key={"text:" + project.id}
                  sources={project.textSources ?? []}
                  attach={async (prepared, retention) => {
                    setBusy(true);
                    try {
                      const result = await attachGuestTextSource(project, prepared, retention);
                      if (result.state === "limit") return { ok: false, message: "Remove a saved text source before attaching another." };
                      if (result.state === "duplicate") return { ok: false, message: "That exact file is already attached." };
                      if (result.state !== "saved") return { ok: false, message: "Could not attach this copy." };
                      applyInputChange(result.project);
                      return { ok: true };
                    } catch (error) {
                      return { ok: false, message: guestStorageMessage(error) };
                    } finally {
                      setBusy(false);
                    }
                  }}
                  remove={async (sourceId) => {
                    setBusy(true);
                    try {
                      const updated = await removeGuestTextSource(project, sourceId);
                      applyInputChange(updated);
                      return { ok: true };
                    } catch (error) {
                      return { ok: false, message: guestStorageMessage(error) };
                    } finally {
                      setBusy(false);
                    }
                  }}
                />
                <GuestArtworkPanel
                  key={"artwork:" + project.id}
                  project={project}
                  onProjectChange={applyInputChange}
                  onBusyChange={setBusy}
                />
                <GuestEvidenceLens key={"evidence:" + project.id} project={project} />
              </fieldset>
            </details>
          </div>
          <aside className={styles.rail} aria-labelledby="studio-project-details">
            <button type="button" className="studio-primary" disabled={busy} onClick={() => navigate("copy")}>Edit release copy →</button>
            <h2 id="studio-project-details" tabIndex={-1}>Project details</h2>
            <dl>
              <div><dt>Draft storage</dt><dd>This browser</dd></div>
              <div><dt>Draft language</dt><dd>{project.language === "en" ? "English" : project.language === "hi" ? "Hindi" : project.language}</dd></div>
              <div><dt>Private text files</dt><dd>{project.textSources?.length ?? 0}</dd></div>
              <div><dt>Artwork</dt><dd>{project.artwork ? "Saved details" : "None"}</dd></div>
            </dl>
            <h2>Account Studio</h2>
            <p>Use your provider after setup. You can also review and copy only the topic, format and language to your account. Nothing moves automatically.</p>
            <div className={styles.railLinks}>
              <Link className="guest-text-link" href="/studio/generate" prefetch={false}
                target="_blank" rel="noopener noreferrer">
                Open account generation<span className="sr-only"> (opens in a new tab)</span>
              </Link>
              <Link className="guest-text-link" href={"/studio/project/" + project.id + "/copy"} prefetch={false}
                target="_blank" rel="noopener noreferrer">
                Copy draft details to account<span className="sr-only"> (opens in a new tab)</span>
              </Link>
            </div>
          </aside>
        </div>
      </section>
    </StudioFrame>
  );
}
