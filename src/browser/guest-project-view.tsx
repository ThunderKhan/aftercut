"use client";

import { useEffect, useState } from "react";
import Link from "next/link";

import { getGuestProject, guestStorageMessage, saveGuestReleaseContext } from "@/browser/guest-project-store";
import { GuestArtworkPanel } from "@/browser/guest-artwork-panel";
import { GuestContextEditor } from "@/browser/guest-context-editor";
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
        <p className="guest-message">Your brief is saved. This screen does not send it to a model.</p>
      </section>
      <GuestContextEditor
        key={project.id}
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
      <GuestQuickKit project={project} />
      <GuestArtworkPanel
        key={project.id}
        project={project}
        onProjectChange={updated => setOutcome({ kind: "loaded", project: updated })}
      />
    </div>
  );
}
