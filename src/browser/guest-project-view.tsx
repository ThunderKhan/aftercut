"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";

import { StudioFrame } from "@/app/studio/studio-frame";
import { getGuestProject, guestStorageMessage } from "@/browser/guest-project-store";
import { GuestQuickKit } from "@/browser/quick-kit";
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
  const project = outcome.kind === "loaded" ? outcome.project : null;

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
    if (project && document.activeElement === document.body) heading.current?.focus();
  }, [project]);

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

  return (
    <StudioFrame title={project.topic} lead={releaseLanguage(project.type).desk}
      actionHref="/studio" actionLabel="All projects" compact headingRef={heading}>
      <div className="guest-handoff">
        <section className="guest-handoff-receipt" aria-labelledby="guest-detail-title">
          <span aria-hidden="true" className="guest-receipt-check">
            <svg width="16" height="16" viewBox="0 0 16 16"><path d="m3 8 3 3 7-7" fill="none" stroke="currentColor" strokeWidth="1.5" /></svg>
          </span>
          <div>
            <h2 id="guest-detail-title">Draft saved</h2>
            <p>Stored only in this browser.</p>
          </div>
        </section>
        <GuestQuickKit project={project} />
      </div>
    </StudioFrame>
  );
}
