"use client";

import { useEffect, useRef, useState, type FormEvent, type RefObject } from "react";
import Image from "next/image";
import Link from "next/link";
import styles from "./release-shelf.module.css";

import {
  deleteGuestProject, getGuestPreviewArtwork, GuestProjectError, guestStorageMessage, listReleaseShelf, type ShelfEntry, renameGuestProject,
  reviewGuestProjectDeletion, type GuestDeleteReview, type RenameReview,
} from "@/browser/guest-project-store";
import { guestFormatLabel, guestTopic, type GuestProject } from "@/services/guest-project";

type Outcome =
  | { kind: "loading" }
  | { kind: "error"; message: string }
  | { kind: "loaded"; projects: ShelfEntry[] };
type Selection = { kind: "rename" | "delete"; project: GuestProject; opener: HTMLElement };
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
  const cancel = useRef<HTMLButtonElement>(null);
  const busy = useRef(false);
  const [pending, setPending] = useState(false);
  const [name, setName] = useState(selection.project.topic);
  const [review, setReview] = useState<RenameReview | null>(null);
  const [deletion, setDeletion] = useState<DeleteReviewState>({ kind: "loading" });
  const [deletionAttempt, setDeletionAttempt] = useState(0);
  const [error, setError] = useState<{ message: string; input: boolean } | null>(null);
  const renaming = selection.kind === "rename";
  const unchanged = renaming && name.trim() === selection.project.topic;

  useEffect(() => {
    const element = dialog.current;
    if (!element) return;
    const opener = selection.opener;
    const fallback = fallbackFocus.current;
    element.showModal();
    (renaming ? firstField.current : cancel.current)?.focus();
    return () => {
      element.close();
      if (opener.isConnected) opener.focus();
      if (document.activeElement !== opener) fallback?.focus();
    };
  }, [renaming, fallbackFocus, selection.opener]);

  useEffect(() => {
    if (review || (!renaming && deletion.kind === "unavailable")) cancel.current?.focus();
  }, [review, renaming, deletion.kind]);

  useEffect(() => {
    if (renaming) return;
    let active = true;
    reviewGuestProjectDeletion(selection.project).then(
      result => { if (active) setDeletion({ kind: "ready", review: result }); },
      error => { if (active) setDeletion(deletionReviewFailure(error)); },
    );
    return () => { active = false; };
  }, [deletionAttempt, renaming, selection.project]);

  function retryDeletionReview() {
    setDeletion({ kind: "loading" });
    setDeletionAttempt(attempt => attempt + 1);
    cancel.current?.focus();
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy.current || unchanged || (!renaming && deletion.kind !== "ready")) return;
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
      if (renaming) {
        const result = await renameGuestProject(selection.project, name, review);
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
      if (renaming) {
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
                  <strong>Renaming changes the brief, not the saved words.</strong>{" "}
                  {review.sample && review.manual ? "The saved template and authored copy will no longer be current." :
                    review.sample ? "The saved template will remain available to read, but can’t be newly approved or exported." :
                      "Bring the authored copy forward and review it again before approving or exporting."}
                </>
              ) : "This name is also the release topic. If you have a kit, you’ll need to confirm the change."}
            </p>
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
          {!renaming && deletion.kind === "unavailable" && deletion.mayRetry && (
            <button type="button" className="guest-quiet" onClick={retryDeletionReview}>Review again</button>
          )}
          {!review && (
            <button type="submit" className={renaming ? "studio-primary" : "guest-danger"}
              disabled={pending || unchanged || (!renaming && deletion.kind !== "ready")}>
              {pending ? savingLabel : actionLabel}
            </button>
          )}
        </div>
      </form>
    </dialog>
  );
}

function formatLabel(project: GuestProject) {
  return [guestFormatLabel(project.type), project.language === "hi" ? "Hindi" : "English"].join(" · ");
}

function LocalThumbnail({ project, artworkId }: { project: GuestProject; artworkId: string }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    let active = true;
    const target = canvas.current;
    if (!target) return;
    async function paint(node: HTMLCanvasElement) {
      const blob = await getGuestPreviewArtwork(project, artworkId);
      if (!active) return;
      const bitmap = await createImageBitmap(blob);
      try {
        if (!active) return;
        const size = Math.min(bitmap.width, bitmap.height);
        const context = node.getContext("2d");
        if (!context) return;
        context.drawImage(bitmap, (bitmap.width - size) / 2, (bitmap.height - size) / 2, size, size, 0, 0, 72, 72);
        node.hidden = false;
      } finally { bitmap.close(); }
    }
    void paint(target).catch(() => { if (active) target.hidden = true; });
    return () => {
      active = false;
      target.hidden = true;
      target.getContext("2d")?.clearRect(0, 0, 72, 72);
    };
  }, [project, artworkId]);
  return <canvas hidden width={72} height={72} ref={canvas} />;
}

export function GuestProjectList() {
  const [thumbnails, setThumbnails] = useState(false);
  const [format, setFormat] = useState("");
  const [approval, setApproval] = useState("");
  const [order, setOrder] = useState("recent");
  const [query, setQuery] = useState("");
  const [outcome, setOutcome] = useState<Outcome>({ kind: "loading" });
  const [attempt, setAttempt] = useState(0);
  const [selection, setSelection] = useState<Selection | null>(null);
  const [notice, setNotice] = useState("");
  const listHeading = useRef<HTMLHeadingElement>(null);
  const shelf = useRef<HTMLElement>(null);

  useEffect(() => {
    function closeOutside(event: PointerEvent) {
      if (!(event.target instanceof Node)) return;
      const open = shelf.current?.querySelector<HTMLDetailsElement>('details[name="aftercut-saved-release-actions"][open]');
      if (open && !open.contains(event.target)) open.open = false;
    }

    document.addEventListener("pointerdown", closeOutside, true);
    return () => document.removeEventListener("pointerdown", closeOutside, true);
  }, []);

  useEffect(() => {
    let current = true;
    listReleaseShelf().then(
      (projects) => {
        if (!current) return;
        setOutcome({ kind: "loaded", projects });
        if (attempt > 0) setNotice(previous => previous || (projects.length === 0 ? "No local drafts found." : "Project list refreshed."));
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
    setSelection(null);
    setQuery("");
    refresh();
    setNotice(project ? "Draft renamed." : "Draft deleted.");
  }

  const all = outcome.kind === "loaded" ? outcome.projects : [];
  const search = query.trim().normalize("NFC").toLowerCase();
  const formats = Array.from(new Set(all.map(({ project }) => guestFormatLabel(project.type))));
  const matches = all.filter(({ project, publicTitle, next }) =>
    (!format || format === guestFormatLabel(project.type)) &&
    (!approval || (approval === "approved") === (next === "Approved")) &&
    [project.topic, publicTitle ?? ""].some(value => value.normalize("NFC").toLowerCase().includes(search)));
  if (order === "created") matches.sort((a, b) => b.project.createdAt.localeCompare(a.project.createdAt));
  if (order === "oldest") matches.reverse();
  if (order === "name") matches.sort((a, b) => a.project.topic.localeCompare(b.project.topic));
  function manage(kind: Selection["kind"], project: GuestProject, button: HTMLButtonElement) {
    const disclosure = button.closest("details");
    const opener = disclosure?.querySelector("summary") ?? button;
    if (disclosure) disclosure.open = false;
    setSelection({ kind, project, opener });
  }

  return (
    <section ref={shelf} className={styles.shelf} aria-labelledby="guest-list-title">
      <h2 className={styles.listHeading} id="guest-list-title" ref={listHeading} tabIndex={-1}>Your projects</h2>
      <p className="guest-message" role="status">{notice || (outcome.kind === "loading"
        ? (attempt > 0 ? "Refreshing projects…" : "Opening browser storage…") : "")}</p>
      {outcome.kind === "error" && (
        <div className="guest-feedback">
          <p className="guest-error" role="alert">{outcome.message}</p>
          <button className="guest-quiet" type="button" onClick={refresh}>Try again</button>
        </div>
      )}
      {outcome.kind === "loaded" && <>
        {all.length === 0 && (
          <div className={styles.empty} data-empty-release-layout>
            <div className={styles.emptyCopy}>
              <h3>Start your first release</h3>
              <Link className="studio-primary" href="/studio" prefetch={false}>New release</Link>
            </div>
            <div className={styles.emptyHero} data-empty-release-hero>
              <Image loading="eager" alt="" src="/landing-tempo/media/form.webp" width={1152} height={648} unoptimized />
            </div>
          </div>
        )}
        {all.length > 0 && <div className={styles.populated}>
          <div className={styles.banner} data-populated-release-banner>
            <Image loading="eager" alt="" src="/landing-tempo/media/form.webp" width={1152} height={648} unoptimized />
          </div>
          <div className={styles.toolbar}>
            <h3>Saved releases</h3>
            <div className={styles.controls}>
              <input type="search" aria-label="Find a release" placeholder="Find a release" value={query}
                onChange={event => setQuery(event.target.value)} />
              <button type="button" onClick={refresh}>Refresh list</button>
              <Link className="studio-primary" href="/studio" prefetch={false}>New release</Link>
            </div>
          </div>
          <div className={styles.filters}>
            {all.some(({ project }) => project.artwork?.retention === "keep-resized") && <label>
              <input type="checkbox" checked={thumbnails} onChange={event => setThumbnails(event.target.checked)} /> Show saved artwork here
            </label>}
            <select aria-label="Filter by format" value={format} onChange={event => setFormat(event.target.value)}>
              <option value="">All formats</option>
              {Array.from(new Set([...formats, format])).filter(Boolean).map(label => <option key={label}>{label}</option>)}
            </select>
            <select aria-label="Filter by approval" value={approval} onChange={event => setApproval(event.target.value)}>
              <option value="">All releases</option><option value="draft">Drafts</option><option value="approved">Approved</option>
            </select>
            <select aria-label="Sort releases" value={order} onChange={event => setOrder(event.target.value)}>
              <option value="created">Newest release</option><option value="recent">Recently edited</option><option value="oldest">Oldest edit</option><option value="name">Name A–Z</option>
            </select>
          </div>
          {matches.length ? <ul className={styles.list} role="list" aria-label={search ? "Search results" : "Saved releases"}>
            {matches.map(({ project, next }) => {
              const route = "/studio/project/" + project.id;
              const titleId = "shelf-title-" + project.id;
              const nextId = "shelf-next-" + project.id;
              return (
                <li key={project.id} className={styles.releaseRow}>
                  <Link className={styles.releaseOpen} href={route + (next === "Approved" ? "?view=review" : "")}
                    aria-labelledby={titleId} aria-describedby={nextId} prefetch={false}>
                    <span className={styles.releaseMark} aria-hidden="true">
                      {thumbnails && project.artwork?.retention === "keep-resized" &&
                        <LocalThumbnail key={project.revision} project={project} artworkId={project.artwork.id} />}
                      <svg viewBox="0 0 20 20" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.35"
                        strokeLinecap="round" strokeLinejoin="round">
                        <path d="M5 3.5h6l4 4v9H5z"/><path d="M11 3.5v4h4M7.5 10.5h5m-5 2.5H11"/>
                      </svg>
                    </span>
                    <span className={styles.releaseInfo}>
                      <strong id={titleId} dir="auto">{project.topic}</strong>
                      <span className={styles.releaseMeta}>
                        <span>{formatLabel(project)}</span>
                        <time dateTime={project.updatedAt}>Brief updated {new Intl.DateTimeFormat(undefined, { dateStyle: "medium" }).format(new Date(project.updatedAt))}</time>
                      </span>
                    </span>
                    <span className={styles.releaseNext} id={nextId}>
                      {next === "Approved" ? "Open approved kit" : next}
                      <svg aria-hidden="true" viewBox="0 0 16 16" width="14" height="14" fill="none" stroke="currentColor"
                        strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round">
                        <path d="M3.5 8h8m-3.25-3.25L11.5 8l-3.25 3.25"/>
                      </svg>
                    </span>
                  </Link>
                  <div className={styles.rowActions}>
                    <Link className={styles.rowAction} href={route + "?view=brief"} aria-describedby={titleId} prefetch={false}>Open brief</Link>
                    <details className={styles.manage} name="aftercut-saved-release-actions"
                      onBlur={event => {
                        const disclosure = event.currentTarget;
                        // Preserve Tab's destination, and don't interfere with
                        // browsers that keep click focus outside buttons.
                        if (disclosure.open && event.relatedTarget instanceof Node &&
                          !disclosure.contains(event.relatedTarget)) disclosure.open = false;
                      }}
                      onKeyDown={event => {
                        const disclosure = event.currentTarget;
                        if (!disclosure.open || event.key !== "Escape") return;
                        event.preventDefault();
                        event.stopPropagation();
                        disclosure.open = false;
                        disclosure.querySelector("summary")?.focus();
                      }}>
                      <summary className={styles.rowAction} aria-label={"Manage " + project.topic}>
                        Manage
                        <svg aria-hidden="true" viewBox="0 0 16 16" width="14" height="14" fill="none" stroke="currentColor"
                          strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round">
                          <path d="m4.5 6.5 3.5 3.5 3.5-3.5"/>
                        </svg>
                      </summary>
                      <div className={styles.managePanel}>
                        <button type="button" aria-label={"Rename " + project.topic}
                          onClick={event => manage("rename", project, event.currentTarget)}>Rename</button>
                        <button type="button" aria-label={"Delete " + project.topic}
                          onClick={event => manage("delete", project, event.currentTarget)}>Delete</button>
                      </div>
                    </details>
                  </div>
                </li>
              );
            })}
          </ul> : <p className="guest-message" role="status">No releases match this search.</p>}
        </div>}
      </>}
      {selection && <EditProjectDialog selection={selection} fallbackFocus={listHeading} onClose={() => setSelection(null)} onSave={accept} />}
    </section>
  );
}
