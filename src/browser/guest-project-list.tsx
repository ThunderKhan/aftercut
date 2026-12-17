"use client";

import { useEffect, useRef, useState, type FormEvent, type RefObject } from "react";
import Link from "next/link";

import {
  changeGuestReleaseLanguage, deleteGuestProject, GuestProjectError, guestStorageMessage, listGuestProjects, renameGuestProject,
  reviewGuestProjectDeletion, type GuestDeleteReview, type RenameReview,
} from "@/browser/guest-project-store";
import { guestFormatLabel, guestTopic, type GuestProject } from "@/services/guest-project";

import { sampleLanguage, sampleLanguageName } from "@/services/generation/sample-language";

type Outcome =
  | { kind: "loading" }
  | { kind: "error"; message: string }
  | { kind: "loaded"; projects: GuestProject[] };
type Selection = { kind: "rename" | "language" | "delete"; project: GuestProject };
type DeleteReviewState =
  | { kind: "loading" }
  | { kind: "ready"; review: GuestDeleteReview }
  | { kind: "unavailable"; message: string; mayRetry: boolean };

function deletionReviewFailure(error: unknown): DeleteReviewState {
  if (error instanceof GuestProjectError && (error.issue === "stale" || error.issue === "missing")) {
    return {
      kind: "unavailable", mayRetry: false,
      message: "This draft changed or is no longer available. Nothing was deleted. Cancel and refresh your project list.",
    };
  }
  if (error instanceof GuestProjectError && error.issue === "unreadable") {
    return {
      kind: "unavailable", mayRetry: true,
      message: "Browser storage couldn’t read what belongs to this draft. Nothing was deleted.",
    };
  }
  return { kind: "unavailable", mayRetry: true, message: guestStorageMessage(error) };
}

function describeDeletion({ kit, manualCopy, hasContext, attachedTextCount, hasArtwork }: GuestDeleteReview) {
  const items: string[] = [];
  if (kit === "sample") items.push("saved sample kit and edits");
  if (kit === "approved") items.push("previously approved sample kit and edits");
  if (kit === "earlier") items.push("earlier saved sample kit and edits");
  if (manualCopy === "draft") items.push("saved authored release copy");
  if (manualCopy === "approved") items.push("approved authored release copy");
  if (manualCopy === "earlier") items.push("earlier authored release copy");
  if (hasContext) items.push("release context");
  if (attachedTextCount) items.push(attachedTextCount + (attachedTextCount === 1 ? " saved text source" : " saved text sources"));
  if (hasArtwork) items.push("saved artwork or palette");
  return items.length ? "This also removes: " + items.join("; ") + "." : "There are no saved kits or attachments to remove.";
}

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
  const languageField = useRef<HTMLSelectElement>(null);
  const cancel = useRef<HTMLButtonElement>(null);
  const busy = useRef(false);
  const [pending, setPending] = useState(false);
  const [name, setName] = useState(selection.project.topic);
  const [language, setLanguage] = useState(selection.project.language);
  const [review, setReview] = useState<RenameReview | null>(null);
  const [deletion, setDeletion] = useState<DeleteReviewState>({ kind: "loading" });
  const [deletionAttempt, setDeletionAttempt] = useState(0);
  const [error, setError] = useState<{ message: string; input: boolean } | null>(null);
  const renaming = selection.kind === "rename";
  const changingLanguage = selection.kind === "language";
  const editing = renaming || changingLanguage;
  const unchanged = renaming ? name.trim() === selection.project.topic
    : changingLanguage && language === selection.project.language;

  useEffect(() => {
    const element = dialog.current;
    if (!element) return;
    const previous = document.activeElement;
    const fallback = fallbackFocus.current;
    element.showModal();
    (renaming ? firstField.current : changingLanguage ? languageField.current : cancel.current)?.focus();
    return () => {
      element.close();
      if (previous instanceof HTMLElement && previous.isConnected) previous.focus();
      else fallback?.focus();
    };
  }, [renaming, changingLanguage, fallbackFocus]);

  useEffect(() => {
    if (review || (!editing && deletion.kind === "unavailable")) cancel.current?.focus();
  }, [review, editing, deletion.kind]);

  useEffect(() => {
    if (editing) return;
    let active = true;
    reviewGuestProjectDeletion(selection.project).then(
      result => { if (active) setDeletion({ kind: "ready", review: result }); },
      error => { if (active) setDeletion(deletionReviewFailure(error)); },
    );
    return () => { active = false; };
  }, [deletionAttempt, editing, selection.project]);

  function retryDeletionReview() {
    setDeletion({ kind: "loading" });
    setDeletionAttempt(attempt => attempt + 1);
    cancel.current?.focus();
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy.current || unchanged || (!editing && deletion.kind !== "ready")) return;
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
      if (editing) {
        const result = changingLanguage ? await changeGuestReleaseLanguage(selection.project, language, review)
          : await renameGuestProject(selection.project, name, review);
        if (result.state === "review") {
          setReview(result.review);
          return;
        }
        onSave(result.project);
      } else if (deletion.kind === "ready") {
        await deleteGuestProject(selection.project, deletion.review);
        onSave(null);
      }
    } catch (cause) {
      if (editing) {
        setReview(null);
        setError({ input: false, message: guestStorageMessage(cause) });
      } else {
        const failure = deletionReviewFailure(cause);
        // If just the kit changed, a fresh review can recover without leaving
        // this dialog. If the draft changed too, the read asks for a refresh.
        setDeletion(cause instanceof GuestProjectError && cause.issue === "stale" ? {
          kind: "unavailable", mayRetry: true,
          message: "The saved contents changed since you reviewed them. Nothing was deleted.",
        } : failure);
      }
    } finally {
      busy.current = false;
      setPending(false);
    }
  }

  const savingLabel = editing ? "Saving…" : "Deleting…";
  const actionLabel = renaming ? (review ? "Rename anyway" : "Save name") : changingLanguage ? (review ? "Change language anyway" : "Save language") : "Delete draft";

  return (
    <dialog
      ref={dialog}
      className="guest-dialog"
      aria-labelledby="guest-dialog-title"
      aria-describedby={editing ? undefined : "guest-delete-help"}
      onCancel={(event) => { event.preventDefault(); if (!busy.current) onClose(); }}
    >
      <form onSubmit={submit} aria-busy={pending} noValidate>
        <h2 id="guest-dialog-title">{renaming ? "Rename draft" : changingLanguage ? "Change release language" : "Delete draft?"}</h2>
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
                  <strong>Renaming changes the brief, not the saved words.</strong>{" "}
                  {review.sample && review.manual ? "The saved template and authored copy will no longer be current." :
                    review.sample ? "The saved template will remain available to read, but can’t be newly approved or exported." :
                      "Bring the authored copy forward and review it again before approving or exporting."}
                </>
              ) : "This name is also the release topic. If you have a kit, you’ll need to confirm the change."}
            </p>
          </div>
        ) : changingLanguage ? (
          <div className="studio-field">
            <label htmlFor="guest-release-language">Release language</label>
            <select id="guest-release-language" ref={languageField} value={language} disabled={pending}
              aria-describedby="guest-rename-help" onChange={(event) => {
                const next = sampleLanguage.safeParse(event.currentTarget.value);
                if (!next.success) return;
                setLanguage(next.data); setReview(null); setError(null);
              }}>
              {sampleLanguage.options.map(value => <option key={value} value={value}>{sampleLanguageName[value]}</option>)}
            </select>
            <p id="guest-rename-help" role="status">{review
              ? "Saved words are kept, but earlier approval and export won’t apply to this brief. Bring authored copy forward and approve it again."
              : "Changing the language won’t translate your words. If you have saved copy, you’ll be asked to confirm."}</p>
          </div>
        ) : (
          <div id="guest-delete-help">
            <p><strong>{selection.project.topic}</strong> will be removed from this browser. This can’t be undone.</p>
            <p role="status" className={deletion.kind === "unavailable" ? "sr-only" : undefined}>
              {deletion.kind === "loading" ? "Checking what will be removed…" :
                deletion.kind === "ready" ? describeDeletion(deletion.review) : ""}
            </p>
            {deletion.kind === "unavailable" && <p role="alert" className="guest-error">{deletion.message}</p>}
            <p>Account copies and downloaded files won’t be deleted.</p>
          </div>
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
          {!editing && deletion.kind === "unavailable" && deletion.mayRetry && (
            <button type="button" className="guest-quiet" onClick={retryDeletionReview}>Review again</button>
          )}
          {!review && (
            <button type="submit" className={editing ? "studio-primary" : "guest-danger"}
              disabled={pending || unchanged || (!editing && deletion.kind !== "ready")}>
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
  const [query, setQuery] = useState("");
  const search = useRef<HTMLInputElement>(null);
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
    setNotice(project ? (selection.kind === "language" ? "Release language saved." : "Draft renamed.") : "Draft deleted.");
  }

  const term = query.normalize("NFC").trim().toLocaleLowerCase();
  const matching = outcome.kind === "loaded"
    ? outcome.projects.filter(project => project.topic.normalize("NFC").toLocaleLowerCase().includes(term))
    : [];

  return (
    <section className="guest-shelf" aria-labelledby="guest-list-title">
      <div className="guest-shelf-header">
        <h2 id="guest-list-title" ref={listHeading} tabIndex={-1}>Your projects</h2>
        {outcome.kind === "loaded" &&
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
      {outcome.kind === "loaded" && outcome.projects.length > 0 && (
        <div className="guest-shelf-search">
          <label htmlFor="guest-project-search">Find a draft</label>
          <div>
            <input id="guest-project-search" ref={search} type="search" value={query}
              autoComplete="off" maxLength={160} onChange={event => setQuery(event.currentTarget.value)} />
            {term && (
              <button className="guest-quiet" type="button" onClick={() => {
                setQuery("");
                search.current?.focus();
              }}>Clear search</button>
            )}
          </div>
          <p className="guest-message" role="status">
            {term ? (matching.length === 1 ? "1 matching draft." : `${matching.length} matching drafts.`) : ""}
          </p>
        </div>
      )}
      {outcome.kind === "loaded" && (
        outcome.projects.length === 0 ? (
          <div className="guest-empty">
            <h3>No local drafts yet.</h3>
            <p>Start with a release topic. No account needed.</p>
          </div>
        ) : matching.length === 0 ? (
          <div className="guest-empty">
            <h3>No drafts match.</h3>
            <p>Try another word from the release topic.</p>
          </div>
        ) : (
          <ul className="guest-projects">
            {matching.map((project) => (
              <li key={project.id}>
                <div className="guest-project-summary">
                  <p className="studio-marker">{guestFormatLabel(project.type)}</p>
                  <Link className="guest-project-link" href={"/studio/project/" + project.id} prefetch={false}>{project.topic}</Link>
                  <time dateTime={project.updatedAt}>Updated {new Intl.DateTimeFormat(undefined, { dateStyle: "medium" }).format(new Date(project.updatedAt))}</time>
                </div>
                <div className="guest-actions">
                  <button className="guest-quiet" type="button" aria-label={"Rename " + project.topic} onClick={() => setSelection({ kind: "rename", project })}>Rename</button>
                  <button className="guest-quiet" type="button" aria-label={"Change release language for " + project.topic} onClick={() => setSelection({ kind: "language", project })}>Change release language</button>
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
