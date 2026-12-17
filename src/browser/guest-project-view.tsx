"use client";

import { useEffect, useState } from "react";
import Link from "next/link";

import { GuestArtworkPanel } from "@/browser/guest-artwork-panel";
import { attachGuestTextSource, getGuestProject, guestStorageMessage, removeGuestTextSource, saveGuestReleaseContext } from "@/browser/guest-project-store";
import { GuestContextEditor } from "@/browser/guest-context-editor";
import { GuestEvidenceLens } from "@/browser/guest-evidence-lens";
import { GuestTextSources } from "@/browser/guest-text-sources";
import { GuestQuickKit } from "@/browser/quick-kit";
import { guestFormatLabel, type GuestProject } from "@/services/guest-project";

type Outcome =
  | { kind: "loading" }
  | { kind: "error"; message: string }
  | { kind: "loaded"; project: GuestProject | null };

export function GuestProjectView({ id }: { id: string }) {
  const [outcome, setOutcome] = useState<Outcome>({ kind: "loading" });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let current = true;
    getGuestProject(id).then(
      (project) => { if (current) setOutcome({ kind: "loaded", project }); },
      (error: unknown) => { if (current) setOutcome({ kind: "error", message: guestStorageMessage(error) }); },
    );
    return () => { current = false; };
  }, [id, attempt]);

  if (outcome.kind === "loading") return <p className="guest-message" role="status">Opening this browser’s draft…</p>;
  if (outcome.kind === "error") return (
    <div className="guest-feedback">
      <p className="guest-error" role="alert">{outcome.message}</p>
      <button className="guest-quiet" type="button" onClick={() => {
        setOutcome({ kind: "loading" }); setAttempt((value) => value + 1);
      }}>Try again</button>
    </div>
  );
  const project = outcome.project;
  if (!project) return (
    <section className="guest-empty" aria-labelledby="guest-missing-title">
      <p className="studio-marker">Local storage only</p>
      <h2 id="guest-missing-title">Draft not found.</h2>
      <p>Use the browser where you created it, or head back to your projects.</p>
      <Link href="/studio" className="studio-primary">Back to projects</Link>
    </section>
  );

  return (
    <div className="space-y-5">
      <section className="studio-brief guest-detail" aria-labelledby="guest-detail-title">
        <p className="studio-marker">01 / Local draft</p>
        <h2 id="guest-detail-title">{project.topic}</h2>
        <p className="guest-detail-meta">{guestFormatLabel(project.type)} · Stored only in this browser</p>
        <p className="guest-message">The local Quick sample uses your topic only. The optional inputs below stay in this browser.</p>
      </section>
      <GuestContextEditor
        key={"context:" + project.id}
        initial={project.releaseContext}
        save={async (draft) => {
          try {
            const updated = await saveGuestReleaseContext(project, draft);
            setOutcome({ kind: "loaded", project: updated });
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
            setOutcome({ kind: "loaded", project: result.project });
            return { ok: true };
          } catch (error) {
            return { ok: false, message: guestStorageMessage(error) };
          }
        }}
        remove={async (sourceId) => {
          try {
            const updated = await removeGuestTextSource(project, sourceId);
            setOutcome({ kind: "loaded", project: updated });
            return { ok: true };
          } catch (error) {
            return { ok: false, message: guestStorageMessage(error) };
          }
        }}
      />
      <GuestArtworkPanel
        key={"artwork:" + project.id}
        project={project}
        onProjectChange={updated => setOutcome({ kind: "loaded", project: updated })}
      />
      <GuestEvidenceLens key={"evidence:" + project.id} project={project} />
      <GuestQuickKit project={project} />
    </div>
  );
}
