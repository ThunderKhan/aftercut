"use client";

import { useEffect, useRef, useState, type FormEvent, type RefObject } from "react";
import Link from "next/link";

import {
  deleteGuestProject, guestStorageMessage, listGuestProjects, renameGuestProject, type RenameReview,
} from "@/browser/guest-project-store";
import { guestFormatLabel, guestTopic, type GuestProject } from "@/services/guest-project";

type Outcome =
  | { kind: "loading" }
  | { kind: "error"; message: string }
  | { kind: "loaded"; projects: GuestProject[] };
type Selection = { kind: "rename" | "delete"; project: GuestProject };

function EditProjectDialog({
  selection, fallbackFocus, onClose, onSave,
}: {
  selection: Selection;
  fallbackFocus: RefObject<HTMLHeadingElement | null>;
  onClose: () => void;
  onSave: (project: GuestProject | null) => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const firstField = useRef<HTMLInputElement>(null);
  const cancel = useRef<HTMLButtonElement>(null);
  const busy = useRef(false);
  const [pending, setPending] = useState(false);
  const [name, setName] = useState(selection.project.topic);
  const [review, setReview] = useState<RenameReview | null>(null);
  const [error, setError] = useState<{ message: string; input: boolean } | null>(null);
  const renaming = selection.kind === "rename";
  const unchanged = renaming && name.trim() === selection.project.topic;

  useEffect(() => {
    const element = dialog.current;
    if (!element) return;
    const previous = document.activeElement;
    const fallback = fallbackFocus.current;
    element.showModal();
    (renaming ? firstField.current : cancel.current)?.focus();
    return () => {
      element.close();
      if (previous instanceof HTMLElement && previous.isConnected) previous.focus();
      else fallback?.focus();
    };
  }, [renaming, fallbackFocus]);

  useEffect(() => {
    if (review) cancel.current?.focus();
  }, [review]);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy.current || unchanged) return;
    const next = guestTopic.safeParse(name);
    if (renaming && !next.success) {
      setError({ input: true, message: next.error.issues[0]?.message ?? "Enter a project name." });
      firstField.current?.focus();
      return;
    }
    busy.current = true;
    setPending(true);
    setError(null);
    try {
      const { id, revision } = selection.project;
      if (renaming) {
        const result = await renameGuestProject(selection.project, name, review);
        if (result.state === "review") {
          setReview(result.review);
          return;
        }
        onSave(result.project);
      } else {
        await deleteGuestProject(id, revision);
        onSave(null);
      }
    } catch (cause) {
      setReview(null);
      setError({ input: false, message: guestStorageMessage(cause) });
    } finally {
      busy.current = false;
      setPending(false);
    }
  }

  const savingLabel = renaming ? "Saving…" : "Deleting…";
  const actionLabel = renaming ? (review ? "Rename anyway" : "Save name") : "Delete draft";

  return (
    <dialog
      ref={dialog}
      className="guest-dialog"
      aria-labelledby="guest-dialog-title"
      aria-describedby={renaming ? undefined : "guest-delete-help"}
      onCancel={(event) => { event.preventDefault(); if (!busy.current) onClose(); }}
    >
      <form onSubmit={submit} aria-busy={pending} noValidate>
        <h2 id="guest-dialog-title">{renaming ? "Rename draft" : "Delete draft?"}</h2>
        {renaming ? (
          <div className="studio-field">
            <label htmlFor="guest-project-name">Project name</label>
            <input
              id="guest-project-name"
              ref={firstField}
              value={name}
              onChange={(event) => {
                setName(event.target.value);
                setReview(null);
                setError(null);
              }}
              readOnly={pending}
              aria-invalid={error?.input || undefined}
              aria-describedby={error?.input ? "guest-dialog-error" : "guest-rename-help"}
            />
            <p id="guest-rename-help" role="status">
              {review ? (
                <>
                  <strong>{review.approved ? "Your approved kit" : "Your current kit"} and its edits will no longer be available.</strong>{" "}
                  Cancel to keep them, or rename and build a new kit.
                </>
              ) : "This name is also the release topic. If you have a kit, you’ll need to confirm the change."}
            </p>
          </div>
        ) : (
          <p id="guest-delete-help"><strong>{selection.project.topic}</strong> will be removed from this browser. This can’t be undone.</p>
        )}
        {error && <p id="guest-dialog-error" className="guest-error" role="alert">{error.message}</p>}
        <div className="guest-actions">
          {review && (
            <button className="guest-danger" type="submit" disabled={pending} aria-describedby="guest-rename-help">
              {pending ? savingLabel : actionLabel}
            </button>
          )}
          <button
            ref={cancel}
            className="guest-quiet"
            type="button"
            onClick={onClose}
            disabled={pending}
            aria-describedby={review ? "guest-rename-help" : undefined}
          >
            Cancel
          </button>
          {!review && (
            <button type="submit" className={renaming ? "studio-primary" : "guest-danger"} disabled={pending || unchanged}>
              {pending ? savingLabel : actionLabel}
            </button>
          )}
        </div>
      </form>
    </dialog>
  );
}

export function GuestProjectList() {
  const [outcome, setOutcome] = useState<Outcome>({ kind: "loading" });
  const [attempt, setAttempt] = useState(0);
  const [selection, setSelection] = useState<Selection | null>(null);
  const [notice, setNotice] = useState("");
  const listHeading = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    let current = true;
    listGuestProjects().then(
      (projects) => {
        if (!current) return;
        setOutcome({ kind: "loaded", projects });
        if (attempt > 0) setNotice(projects.length === 0 ? "No local drafts found." : "Project list refreshed.");
      },
      (error: unknown) => { if (current) setOutcome({ kind: "error", message: guestStorageMessage(error) }); },
    );
    return () => { current = false; };
  }, [attempt]);

  function refresh() {
    // Refresh and Retry both leave the DOM while loading. Move focus to the
    // stable list heading now, not after the person may have moved elsewhere.
    listHeading.current?.focus();
    setNotice("");
    setOutcome({ kind: "loading" });
    setAttempt((value) => value + 1);
  }

  function accept(project: GuestProject | null) {
    if (!selection) return;
    const id = selection.project.id;
    setOutcome((current) => {
      if (current.kind !== "loaded") return current;
      const rows = project ? current.projects.map((row) => row.id === id ? project : row) :
        current.projects.filter((row) => row.id !== id);
      rows.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt) || a.id.localeCompare(b.id));
      return { kind: "loaded", projects: rows };
    });
    setSelection(null);
    setNotice(project ? "Draft renamed." : "Draft deleted.");
  }

  return (
    <section className="guest-shelf" aria-labelledby="guest-list-title">
      <div className="guest-shelf-header">
        <h2 id="guest-list-title" ref={listHeading} tabIndex={-1}>Your projects</h2>
        {outcome.kind === "loaded" && outcome.projects.length > 0 &&
          <button className="guest-quiet" type="button" onClick={refresh}>Refresh list</button>}
      </div>
      <p className="guest-message" role="status">{notice || (outcome.kind === "loading"
        ? (attempt > 0 ? "Refreshing projects…" : "Opening browser storage…") : "")}</p>
      {outcome.kind === "error" && (
        <div className="guest-feedback">
          <p className="guest-error" role="alert">{outcome.message}</p>
          <button className="guest-quiet" type="button" onClick={refresh}>Try again</button>
        </div>
      )}
      {outcome.kind === "loaded" && (
        outcome.projects.length === 0 ? (
          <div className="guest-empty">
            <p className="studio-marker">Ready when you are</p>
            <h3>No local drafts yet.</h3>
            <p>Start with a topic. No account, upload or network service is needed.</p>
            <Link className="studio-primary" href="/studio/new">Create your first project</Link>
          </div>
        ) : (
          <ul className="guest-projects">
            {outcome.projects.map((project) => (
              <li key={project.id}>
                <div className="guest-project-summary">
                  <p className="studio-marker">{guestFormatLabel(project.type)}</p>
                  <Link className="guest-project-link" href={"/studio/project/" + project.id} prefetch={false}>{project.topic}</Link>
                  <time dateTime={project.updatedAt}>Updated {new Intl.DateTimeFormat(undefined, { dateStyle: "medium" }).format(new Date(project.updatedAt))}</time>
                </div>
                <div className="guest-actions">
                  <button className="guest-quiet" type="button" aria-label={"Rename " + project.topic} onClick={() => setSelection({ kind: "rename", project })}>Rename</button>
                  <button className="guest-quiet guest-delete-trigger" type="button" aria-label={"Delete " + project.topic} onClick={() => setSelection({ kind: "delete", project })}>Delete</button>
                </div>
              </li>
            ))}
          </ul>
        )
      )}
      {selection && <EditProjectDialog selection={selection} fallbackFocus={listHeading} onClose={() => setSelection(null)} onSave={accept} />}
    </section>
  );
}
