"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";

import { AccountGenerationEntry } from "@/app/studio/account-generation-entry";
import { StudioFrame } from "@/app/studio/studio-frame";
import { GuestArtworkPanel } from "@/browser/guest-artwork-panel";
import { GuestContextEditor } from "@/browser/guest-context-editor";
import { GuestEvidenceLens } from "@/browser/guest-evidence-lens";
import { attachGuestTextSource, getGuestProject, guestStorageMessage, removeGuestTextSource, saveGuestReleaseContext } from "@/browser/guest-project-store";
import { GuestTextSources } from "@/browser/guest-text-sources";
import { GuestQuickKit, type GuestKitStep } from "@/browser/quick-kit";
import { releaseLanguage } from "@/browser/guest-release-language";
import type { GuestProject } from "@/services/guest-project";

type Outcome =
  | { kind: "loading" }
  | { kind: "error"; message: string }
  | { kind: "loaded"; project: GuestProject | null };

export function GuestProjectView({ id }: { id: string }) {
  const [outcome, setOutcome] = useState<Outcome>({ kind: "loading" });
  const [attempt, setAttempt] = useState(0);
  const heading = useRef<HTMLHeadingElement>(null);
  const privateInputs = useRef<HTMLDetailsElement>(null);
  const [inputNotice, setInputNotice] = useState("");
  const [kitStep, setKitStep] = useState<GuestKitStep | null>(null);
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
      setInputNotice("Private inputs saved. Any previous sample and approval are out of date.");
    }
    setOutcome({ kind: "loaded", project: updated });
  }

  const step = kitStep && kitStep.revision === project.revision ? kitStep.status : "loading";
  const reviewAvailable = step === "review";
  const staleNotice = reviewAvailable ? "" : inputNotice;
  const reviewHint = step === "loading" ? "Checking saved sample" :
    step === "unavailable" ? "Open the saved sample first" : "Build a local sample first";

  return (
    <StudioFrame title={project.topic} lead={releaseLanguage(project.type).desk}
      actionHref="/studio" actionLabel="All projects" compact headingRef={heading}>
      <div className="guest-handoff">
        <aside className="guest-workflow">
          <section className="guest-handoff-receipt" aria-labelledby="guest-detail-title">
            <span aria-hidden="true" className="guest-receipt-check">
              <svg width="16" height="16" viewBox="0 0 16 16"><path d="m3 8 3 3 7-7" fill="none" stroke="currentColor" strokeWidth="1.5" /></svg>
            </span>
            <div>
              <h2 id="guest-detail-title">Draft saved</h2>
              <p>Stored only in this browser.</p>
            </div>
          </section>
          <nav aria-label="Release workflow" className="guest-workflow-nav">
            <ol>
              <li>
                <a href="#release-kit" aria-current={step === "build" ? "step" : undefined}>
                  <span className="guest-step-number" aria-hidden="true">1</span>
                  <span>Local sample kit</span>
                </a>
              </li>
              <li>
                {reviewAvailable ? (
                  <a href="#review-release-kit" aria-current="step">
                    <span className="guest-step-number" aria-hidden="true">2</span>
                    <span>Review and export</span>
                  </a>
                ) : (
                  <div className="guest-workflow-wait">
                    <span className="guest-step-number" aria-hidden="true">2</span>
                    <div>Review and export<small>{reviewHint}</small></div>
                  </div>
                )}
              </li>
            </ol>
            <a className="guest-workflow-inputs" href="#studio-private-inputs" onClick={event => {
              if (event.button === 0 && !event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey && privateInputs.current) {
                privateInputs.current.open = true;
              }
            }}>Private inputs <span>Optional</span></a>
            <p className="guest-workflow-note">Not used in this sample. Saving input changes makes any existing kit and approval out of date.</p>
          </nav>
        </aside>
        <div className="min-w-0">
          <p role="status" className={staleNotice ? "guest-message guest-workflow-status" : "sr-only"}>{staleNotice}</p>
          <GuestQuickKit project={project} onStepChange={setKitStep} />
          <AccountGenerationEntry />
          <p className="guest-workflow-note">
            <Link className="guest-text-link" href={"/studio/project/" + project.id + "/copy"} prefetch={false}
              target="_blank" rel="noopener noreferrer">
              Review a copy for your account<span className="sr-only"> (opens in a new tab)</span>
            </Link>
          </p>
          <details ref={privateInputs} className="guest-context studio-brief">
            <summary id="studio-private-inputs" className="guest-workflow-target">
              <span className="studio-marker">Optional</span>
              <strong>Private release inputs</strong>
            </summary>
            <p className="guest-context-note">
              Context, text files and artwork stay in this browser. The local sample uses your topic, format and chosen template language.
              If you already have a kit, copy or download anything you need before changing inputs.
              Saving a change makes that kit and its approval out of date.
            </p>
            <GuestContextEditor
              key={"context:" + project.id}
              initial={project.releaseContext}
              save={async (draft) => {
                try {
                  const updated = await saveGuestReleaseContext(project, draft);
                  applyInputChange(updated);
                  return updated.releaseContext ? { ok: true, value: updated.releaseContext } : { ok: true };
                } catch (error) {
                  return { ok: false, message: guestStorageMessage(error) };
                }
              }}
            />
            <GuestTextSources
              key={"text:" + project.id}
              sources={project.textSources ?? []}
              attach={async (prepared, retention) => {
                try {
                  const result = await attachGuestTextSource(project, prepared, retention);
                  if (result.state === "limit") return { ok: false, message: "Remove a saved text source before attaching another." };
                  if (result.state === "duplicate") return { ok: false, message: "That exact file is already attached." };
                  if (result.state !== "saved") return { ok: false, message: "Could not attach this copy." };
                  applyInputChange(result.project);
                  return { ok: true };
                } catch (error) {
                  return { ok: false, message: guestStorageMessage(error) };
                }
              }}
              remove={async (sourceId) => {
                try {
                  const updated = await removeGuestTextSource(project, sourceId);
                  applyInputChange(updated);
                  return { ok: true };
                } catch (error) {
                  return { ok: false, message: guestStorageMessage(error) };
                }
              }}
            />
            <GuestArtworkPanel
              key={"artwork:" + project.id}
              project={project}
              onProjectChange={applyInputChange}
            />
            <GuestEvidenceLens key={"evidence:" + project.id} project={project} />
          </details>
        </div>
      </div>
    </StudioFrame>
  );
}
