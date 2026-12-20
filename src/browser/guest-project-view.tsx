"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import Link from "next/link";

import { StudioFrame } from "@/app/studio/studio-frame";
import { GuestArtworkPanel } from "@/browser/guest-artwork-panel";
import { GuestContextEditor } from "@/browser/guest-context-editor";
import { useGuestDraftExit } from "@/browser/guest-draft-exit";
import { GuestEvidenceLens } from "@/browser/guest-evidence-lens";
import { attachGuestTextSource, getGuestProject, guestStorageMessage, removeGuestTextSource, saveGuestPrivateReviewPhrases, saveGuestProjectPreferences, saveGuestReleaseContext } from "@/browser/guest-project-store";
import { GuestPrivateReviewPhrases } from "@/browser/guest-private-review-phrases";
import { GuestProjectPreferences } from "@/browser/guest-project-preferences";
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
  const [outcome, setOutcome] = useState<Outcome>({ kind: "loading" });
  const [attempt, setAttempt] = useState(0);
  const heading = useRef<HTMLHeadingElement>(null);
  const privateInputs = useRef<HTMLDetailsElement>(null);
  const [inputNotice, setInputNotice] = useState("");
  const [manualDirty, setManualDirty] = useState(false);
  const [legacyDirty, setLegacyDirty] = useState(false);
  const [preferencesDirty, setPreferencesDirty] = useState(false);
  const [phrasesDirty, setPhrasesDirty] = useState(false);
  const revisionInputsDirty = preferencesDirty || phrasesDirty;
  const copyDirty = manualDirty || legacyDirty;
  const draftExit = useGuestDraftExit({
    dirty: copyDirty || revisionInputsDirty, heading,
    description: phrasesDirty ? "Your unsaved private phrase changes will be lost. Save them before leaving." :
      preferencesDirty ? "Your unsaved preference changes will be lost. Save them before leaving." :
      "Your unsaved release copy will be lost. Keep editing to save your draft before leaving.",
  });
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

  // Focus the destination on commit. A queued animation frame can otherwise
  // steal focus back after the user has already followed a readiness finding.
  const focusDestination = useRef<GuestStage | null>(null);
  useLayoutEffect(() => {
    if (focusDestination.current !== stage) return;
    focusDestination.current = null;
    document.getElementById(stage === "brief" ? "studio-private-inputs" : "studio-release-copy")?.focus();
  }, [stage]);

  function navigate(value: GuestStage) {
    if (busy || revisionInputsDirty) return;
    focusDestination.current = value === stage ? null : value;
    setStage(value);
  }

  if (!project) {
    return (
      <StudioFrame title="Release project" lead="Drafts are stored in this browser." actionHref="/studio/projects" actionLabel="View saved releases" compact>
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
            <Link href="/studio/projects" className="studio-primary">Back to saved releases</Link>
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

  return (
    <StudioFrame title={project.topic} lead={releaseLanguage(project.type).desk}
      actionHref="/studio/projects" actionLabel="View saved releases" compact headingRef={heading} onProjectExit={draftExit.guardExit}>
      {draftExit.prompt}
      <ReleaseSteps steps={["brief", "copy", "preview", "review"]} current={stage} onChange={navigate} disabled={busy || revisionInputsDirty} />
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
              {copyDirty && <p className="guest-context-note">Save your unsaved release copy before changing the brief.</p>}
              <fieldset className={styles.inputs} disabled={copyDirty || revisionInputsDirty || busy}>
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
              <GuestPrivateReviewPhrases key={project.id} phrases={project.protectedFacts ?? []}
                disabled={copyDirty || preferencesDirty || busy} onDirtyChange={setPhrasesDirty}
                onSave={async phrases => {
                  setBusy(true);
                  try {
                    const updated = await saveGuestPrivateReviewPhrases(project, phrases);
                    setOutcome({ kind: "loaded", project: updated });
                    return { ok: true, phrases: updated.protectedFacts ?? [] };
                  } catch (error) {
                    return { ok: false, message: guestStorageMessage(error) };
                  } finally {
                    setBusy(false);
                  }
                }} />
            </details>
          </div>
          <aside className={styles.rail} aria-labelledby="studio-project-details">
            <button type="button" className="studio-primary" disabled={busy || revisionInputsDirty} onClick={() => navigate("copy")}>Edit release copy →</button>
            <h2 id="studio-project-details" tabIndex={-1}>Project details</h2>
            <dl>
              <div><dt>Draft storage</dt><dd>This browser</dd></div>
              <div><dt>Private text files</dt><dd>{project.textSources?.length ?? 0}</dd></div>
              <div><dt>Artwork</dt><dd>{project.artwork ? "Saved details" : "None"}</dd></div>
            </dl>
            <GuestProjectPreferences key={project.id} preferences={{ language: project.language, type: project.type }} disabled={copyDirty || phrasesDirty || busy}
              onDirtyChange={setPreferencesDirty} onSave={async values => {
                setBusy(true);
                try {
                  const updated = await saveGuestProjectPreferences(project, values);
                  setOutcome({ kind: "loaded", project: updated });
                  return { ok: true };
                } catch (error) {
                  return { ok: false, message: guestStorageMessage(error) };
                } finally {
                  setBusy(false);
                }
              }} />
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
