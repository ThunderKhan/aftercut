"use client";

import Link from "next/link";
import Image from "next/image";
import { useEffect, useRef, useState, type FormEvent } from "react";

import {
  accountProjectDraft, accountProjectType, type AccountProjectDraft, type AccountProjectSummary,
} from "@/services/account-projects";

import { useGuestDraftExit } from "@/browser/guest-draft-exit";

import { StudioFrame } from "../studio-frame";
import { listAccountProjects, openAccountProject, sameDetails, saveAccountProject, type ProjectList } from "./account-project-client";
import styles from "./account-workspace.module.css";

type Access = ProjectList | { state: "loading" };
type Details = { topic: string; format: NonNullable<AccountProjectDraft["type"]> | ""; language: string };
type Editor = { base: AccountProjectSummary | null; details: Details };
type Recovery = { kind: "check" | "choose-create" } | { kind: "compare"; saved: AccountProjectSummary };
type Selection = { kind: "new" } | { kind: "open"; id: string };
type Feedback = { message: string; error?: true };

const formats = {
  song: "Song", film: "Film", "music-video": "Music video", trailer: "Trailer",
} as const;
const languages = { en: "English", hi: "Hindi" } as const;
const emptyDetails: Details = { topic: "", format: "", language: "en" };
const dates = new Intl.DateTimeFormat(undefined, { dateStyle: "medium" });

function detailsOf(project: AccountProjectSummary): Details {
  return { topic: project.topic, format: project.type ?? "", language: project.language };
}

function draftOf(details: Details) {
  return accountProjectDraft.safeParse({
    topic: details.topic, language: details.language, ...(details.format ? { type: details.format } : {}),
  });
}

function edited(editor: Editor | null) {
  if (!editor) return false;
  const base = editor.base ? detailsOf(editor.base) : emptyDetails;
  const { details } = editor;
  return details.topic.trim() !== base.topic || details.format !== base.format || details.language !== base.language;
}

export function AccountWorkspace({ initialProject }: { initialProject: string | null }) {
  const [access, setAccess] = useState<Access>({ state: "loading" });
  const [editor, setEditor] = useState<Editor | null>(null);
  const [busy, setBusy] = useState<"refresh" | "open" | "save" | null>(null);
  const [feedback, setFeedback] = useState<Feedback | null>(null);
  const [topicError, setTopicError] = useState("");
  const [recovery, setRecovery] = useState<Recovery | null>(null);
  const [switchTo, setSwitchTo] = useState<Selection | null>(null);
  const [hasSuspendedEdits, setHasSuspendedEdits] = useState(false);
  const active = useRef<AbortController | null>(null);
  const ownerStamp = useRef<string | null>(null);
  const suspendedEditor = useRef<{ stamp: string; editor: Editor } | null>(null);
  const editorHeading = useRef<HTMLHeadingElement>(null);
  const topicField = useRef<HTMLInputElement>(null);
  const switchTrigger = useRef<HTMLButtonElement | null>(null);
  const keepEditing = useRef<HTMLButtonElement>(null);
  const ready = access.state === "ready" ? access : null;
  const heading = useRef<HTMLHeadingElement>(null);
  const settingsExit = useGuestDraftExit({
    heading,
    dirty: edited(editor) || Boolean(recovery) || hasSuspendedEdits,
    description: "Unsaved account draft details are only in this tab. Keep editing to save them before opening Settings.",
  });

  useEffect(() => {
    const request = new AbortController();
    active.current = request;
    async function openWorkspace() {
      const next = await listAccountProjects(request.signal);
      if (request.signal.aborted) return;
      if (next.state !== "ready" || !initialProject) {
        if (next.state === "ready") ownerStamp.current = next.stamp;
        setAccess(next);
        return;
      }
      const selected = await openAccountProject(initialProject, next.stamp, request.signal);
      if (request.signal.aborted) return;
      if (selected.state === "sign-in" || selected.state === "restricted" || selected.state === "different-account") {
        setAccess({ state: selected.state });
        return;
      }
      ownerStamp.current = next.stamp;
      setAccess(next);
      if (selected.state === "saved") {
        setEditor({ base: selected.project, details: detailsOf(selected.project) });
        requestAnimationFrame(() => editorHeading.current?.focus());
      } else {
        setFeedback({ error: true, message: "The linked draft could not be opened in this account." });
      }
    }
    void openWorkspace().finally(() => { if (active.current === request) active.current = null; });
    const abort = () => active.current?.abort();
    const restore = (event: PageTransitionEvent) => { if (event.persisted) window.location.reload(); };
    window.addEventListener("pagehide", abort);
    window.addEventListener("pageshow", restore);
    return () => {
      abort();
      window.removeEventListener("pagehide", abort);
      window.removeEventListener("pageshow", restore);
    };
  }, [initialProject]);

  useEffect(() => { if (switchTo) keepEditing.current?.focus(); }, [switchTo]);

  function begin(kind: NonNullable<typeof busy>) {
    if (active.current) return null;
    const controller = new AbortController();
    active.current = controller;
    setBusy(kind);
    setFeedback(null);
    return controller;
  }

  function end(request: AbortController) {
    if (active.current === request) {
      active.current = null;
      if (!request.signal.aborted) setBusy(null);
    }
  }

  function clearSession(state: "sign-in" | "restricted" | "different-account") {
    // Unsaved fields stay only in memory. A new/other session cannot see them
    // or silently adopt them as its own work.
    if (ownerStamp.current && editor && (edited(editor) || recovery)) {
      suspendedEditor.current = { stamp: ownerStamp.current, editor };
      setHasSuspendedEdits(true);
    }
    ownerStamp.current = null;
    setAccess({ state });
    setEditor(null);
    setRecovery(null);
    setSwitchTo(null);
    setTopicError("");
    setFeedback({ error: true, message: suspendedEditor.current
      ? "Account access changed. Unsaved edits are hidden until their original verified session is available."
      : "Account access changed. Check the current session before opening a draft." });
  }

  function install(project: AccountProjectSummary) {
    setEditor({ base: project, details: detailsOf(project) });
    setRecovery(null);
    setTopicError("");
  }

  function syncSummary(project: AccountProjectSummary) {
    setAccess(current => {
      if (current.state !== "ready") return current;
      const next = [project, ...current.projects.filter(row => row.id !== project.id)]
        .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt) || a.id.localeCompare(b.id));
      return { ...current, projects: next.slice(0, 25), hasMore: current.hasMore || next.length > 25 };
    });
  }

  async function refresh(recover = false) {
    const request = begin("refresh");
    if (!request) return;
    try {
      const next = await listAccountProjects(request.signal);
      if (request.signal.aborted) return;
      if (next.state === "sign-in" || next.state === "restricted") {
        clearSession(next.state);
        return;
      }
      if (next.state !== "ready") {
        setAccess(next);
        if (editor) setFeedback({ error: true, message: "Couldn’t confirm storage. Unsaved details are kept in this tab until access is checked." });
        return;
      }
      if (ownerStamp.current && next.stamp !== ownerStamp.current) {
        clearSession("different-account");
        return;
      }
      ownerStamp.current = next.stamp;
      setAccess(next);
      if (suspendedEditor.current?.stamp === next.stamp) {
        setEditor(suspendedEditor.current.editor);
        setRecovery({ kind: "check" });
        suspendedEditor.current = null;
        setHasSuspendedEdits(false);
        setFeedback({ message: "Recovered the unsaved details from this session. Check the saved draft before saving." });
        requestAnimationFrame(() => editorHeading.current?.focus());
        return;
      }
      if (!recover || !editor) {
        setFeedback({ message: "Project list updated." });
        return;
      }
      if (!editor.base) {
        setRecovery({ kind: "choose-create" });
        return;
      }
      const result = await openAccountProject(editor.base.id, next.stamp, request.signal);
      if (request.signal.aborted) return;
      if (result.state === "sign-in" || result.state === "restricted" || result.state === "different-account") {
        clearSession(result.state);
      } else if (result.state !== "saved") {
        setFeedback({ error: true, message: "Couldn’t verify the saved draft. Your form remains unchanged." });
      } else {
        syncSummary(result.project);
        const draft = draftOf(editor.details);
        if (draft.success && sameDetails(result.project, draft.data)) {
          install(result.project);
          setFeedback({ message: "The saved draft already matches these details." });
        } else if (editor.base.revision === result.project.revision) {
          setRecovery(null);
          setFeedback({ message: "The saved revision is unchanged. Your edits are still in the form." });
        } else {
          setRecovery({ kind: "compare", saved: result.project });
        }
      }
    } finally {
      end(request);
    }
  }

  async function choose(selection: Selection) {
    if (!ready || active.current) return;
    setSwitchTo(null);
    if (selection.kind === "new") {
      setEditor({ base: null, details: emptyDetails });
      setRecovery(null);
      setFeedback(null);
      setTopicError("");
      requestAnimationFrame(() => editorHeading.current?.focus());
      return;
    }
    const request = begin("open");
    if (!request) return;
    try {
      const result = await openAccountProject(selection.id, ready.stamp, request.signal);
      if (request.signal.aborted) return;
      if (result.state === "sign-in" || result.state === "restricted" || result.state === "different-account") {
        clearSession(result.state);
      } else if (result.state !== "saved") {
        setFeedback({ error: true, message: "Couldn’t open this draft in the current account." });
      } else {
        syncSummary(result.project);
        install(result.project);
        requestAnimationFrame(() => editorHeading.current?.focus());
      }
    } finally {
      end(request);
    }
  }

  function requestChoice(selection: Selection, trigger: HTMLButtonElement) {
    if (active.current || (selection.kind === "open" && selection.id === editor?.base?.id)) return;
    if (edited(editor) || recovery) {
      switchTrigger.current = trigger;
      setSwitchTo(selection);
    } else void choose(selection);
  }

  function change(details: Partial<Details>) {
    setEditor(current => current ? { ...current, details: { ...current.details, ...details } } : null);
    setFeedback(null);
    if (details.topic !== undefined) setTopicError("");
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!ready || !editor || recovery || switchTo || !edited(editor) || active.current) return;
    const draft = draftOf(editor.details);
    if (!draft.success) {
      setTopicError("Enter a draft topic of 1 to 160 characters.");
      requestAnimationFrame(() => topicField.current?.focus());
      return;
    }
    const request = begin("save");
    if (!request) return;
    try {
      const result = await saveAccountProject(draft.data, ready.stamp, editor.base, request.signal);
      if (request.signal.aborted) return;
      if (result.state === "saved") {
        syncSummary(result.project);
        install(result.project);
        setFeedback({ message: editor.base ? "Draft details saved." : "Account draft created." });
      } else if (result.state === "sign-in" || result.state === "restricted" || result.state === "different-account") {
        clearSession(result.state);
      } else if (result.state === "invalid") {
        setFeedback({ error: true, message: "The draft was not saved. Check your project details." });
      } else {
        setRecovery({ kind: "check" });
        setFeedback({ error: true, message: result.state === "stale"
          ? "The draft or account changed. Check what is saved before trying again."
          : "Saving was not confirmed. Check what is saved before trying again." });
      }
    } finally {
      end(request);
    }
  }

  function compareWith(saved: AccountProjectSummary, keepMine: boolean) {
    if (!editor?.base) return;
    const oldest = detailsOf(editor.base);
    const latest = detailsOf(saved);
    const mine = editor.details;
    setEditor({ base: saved, details: keepMine ? {
      topic: oldest.topic === mine.topic.trim() ? latest.topic : mine.topic,
      format: oldest.format === mine.format ? latest.format : mine.format,
      language: oldest.language === mine.language ? latest.language : mine.language,
    } : latest });
    setRecovery(null);
    setTopicError("");
    setFeedback({ message: keepMine ? "Your edits are still unsaved. Review them before saving over the latest revision." : "Showing the latest saved details." });
    requestAnimationFrame(() => editorHeading.current?.focus());
  }

  return (
    <StudioFrame compact surface="account" title="Account projects"
      lead="Save draft details to your signed-in account. Guest drafts and generated kits stay separate."
      actionHref="/studio/projects" actionLabel="Browser projects" headingRef={heading}
      onSettingsExit={(event, href) => {
        if (busy === "save") event.preventDefault();
        else settingsExit.guardExit(event, href);
      }}>
      {settingsExit.prompt}
      <section className={styles.workspace} aria-label="Account draft workspace">
      {access.state === "loading" && <p role="status">Checking account project storage…</p>}
      {access.state !== "loading" && !ready && <div className={styles.accessIntro}>
        <Image loading="eager" src="/landing-tempo/media/wave.webp" alt="" width={440} height={248} unoptimized />
        <div>
          <h2>{access.state === "sign-in" ? "Sign in to open your drafts" : "Account drafts are unavailable"}</h2>
          {access.state === "closed" && <p>Account storage is off on this installation. You can write, approve and export in this browser.</p>}
          {access.state === "sign-in" && <p>Verify your second factor after signing in, then check your account access.</p>}
          {access.state === "restricted" && <p>Account project storage isn’t available from this address.</p>}
          {access.state !== "closed" && access.state !== "sign-in" && access.state !== "restricted" &&
            <p>Account project access couldn’t be confirmed.</p>}
          <div className={styles.row}>
            {access.state === "sign-in" && <Link className="studio-primary" href="/login" prefetch={false} target="_blank" rel="noopener noreferrer">
              Sign in<span className="sr-only"> (opens in a new tab)</span>
            </Link>}
            <Link href="/studio/projects" className={access.state === "sign-in" ? "guest-quiet" : "studio-primary"} prefetch={false}>Open browser drafts</Link>
            <button type="button" className="guest-quiet" disabled={busy !== null}
              onClick={() => void refresh(Boolean(recovery))}>Check account access</button>
          </div>
        </div>
      </div>}
      <p className={feedback?.error ? styles.error : "sr-only"} role="alert">{feedback?.error ? feedback.message : ""}</p>
      <p className={feedback && !feedback.error ? styles.note : "sr-only"} role="status">{feedback && !feedback.error ? feedback.message : ""}</p>
      {ready && (
        <div className={styles.columns}>
          <section className={styles.projects} aria-labelledby="account-projects-list">
            <div className={styles.row}>
              <h2 id="account-projects-list">Recent drafts</h2>
              <button type="button" className="guest-quiet" disabled={busy !== null}
                onClick={event => requestChoice({ kind: "new" }, event.currentTarget)}>New draft</button>
            </div>
            <button type="button" className={styles.linkButton} disabled={busy !== null} onClick={() => void refresh(Boolean(recovery))}>
              {busy === "refresh" ? "Checking saved drafts…" : "Refresh list"}
            </button>
            {!ready.projects.length && <p className={styles.note}>No drafts are saved to this account yet.</p>}
            <ul className={styles.projectList} aria-label="Recently updated account drafts">
              {ready.projects.map(project => <li key={project.id}>
                <button type="button" disabled={busy !== null} aria-current={editor?.base?.id === project.id ? "true" : undefined}
                  onClick={event => requestChoice({ kind: "open", id: project.id }, event.currentTarget)}>
                  <strong>{project.topic}</strong>
                  <span>{project.type ? formats[project.type] : "No format"} · <time dateTime={project.updatedAt}>{dates.format(new Date(project.updatedAt))}</time></span>
                </button>
              </li>)}
            </ul>
            {ready.hasMore && <p className={styles.note}>Showing the 25 most recently updated drafts.</p>}
          </section>
          <div className={styles.panel}>
            {switchTo && <div className={styles.decision} role="group" aria-labelledby="account-discard-title">
              <h2 id="account-discard-title">Leave these unsaved details?</h2>
              <p>They’re only in this tab. Opening another draft won’t save them.</p>
              <div className={styles.row}>
                <button type="button" className="guest-quiet" ref={keepEditing} onClick={() => {
                  setSwitchTo(null);
                  requestAnimationFrame(() => switchTrigger.current?.focus());
                }}>Keep editing</button>
                <button type="button" className="guest-danger" onClick={() => void choose(switchTo)}>Discard and {switchTo.kind === "new" ? "start new draft" : "open draft"}</button>
              </div>
            </div>}
            {busy === "open" && <p role="status">Opening saved draft…</p>}
            {!editor && <div className={styles.empty}>
              <h2>Keep the release brief together</h2>
              <p>Open a saved draft or start a new one. Account drafts store the topic, format and language only.</p>
              <div><button type="button" className="studio-primary" disabled={busy !== null}
                onClick={event => requestChoice({ kind: "new" }, event.currentTarget)}>Start an account draft</button></div>
            </div>}
            {editor && <form className={styles.editor} method="post" autoComplete="off" noValidate onSubmit={event => void submit(event)} aria-busy={busy === "save"}>
              <h2 tabIndex={-1} ref={editorHeading}>{editor.base ? "Draft details" : "New account draft"}</h2>
              <p className={styles.note}>{editor.base ? "Only saving changes updates the account draft." : "Saving creates an account draft, not a guest draft or a generated kit."}</p>
              <div className={styles.field}>
                <label htmlFor="account-topic">Release topic</label>
                <input id="account-topic" ref={topicField} required maxLength={160} value={editor.details.topic}
                  aria-invalid={topicError ? true : undefined} aria-describedby={topicError ? "account-topic-error" : undefined}
                  onChange={event => change({ topic: event.currentTarget.value })} readOnly={busy !== null || switchTo !== null || recovery?.kind === "compare"} />
                {topicError && <p id="account-topic-error" className={styles.error}>{topicError}</p>}
              </div>
              <div className={styles.options}>
                <label className={styles.field}>
                  Release format
                  <select value={editor.details.format} disabled={busy !== null || switchTo !== null || recovery?.kind === "compare"} onChange={event => {
                    const parsed = accountProjectType.safeParse(event.currentTarget.value);
                    change({ format: parsed.success ? parsed.data : "" });
                  }}>
                    <option value="">No format</option>
                    {Object.entries(formats).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
                  </select>
                </label>
                <label className={styles.field}>
                  Output language
                  <select value={editor.details.language} disabled={busy !== null || switchTo !== null || recovery?.kind === "compare"}
                    onChange={event => change({ language: event.currentTarget.value })}>
                    {!Object.hasOwn(languages, editor.details.language) &&
                      <option value={editor.details.language}>{editor.details.language} (current)</option>}
                    {Object.entries(languages).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
                  </select>
                </label>
              </div>
              {recovery?.kind === "check" && <div className={styles.decision}>
                <p>Saving is paused until you check what is saved.</p>
                <div><button type="button" className="guest-quiet" disabled={busy !== null} onClick={() => void refresh(true)}>
                  {busy === "refresh" ? "Checking saved drafts…" : "Check saved drafts"}
                </button></div>
              </div>}
              {recovery?.kind === "choose-create" && <div className={styles.decision}>
                <h3>Check your recent drafts</h3>
                <p>If your earlier draft is listed, open it instead. Saving this form again may create another draft.</p>
                <div><button type="button" className="guest-quiet" onClick={() => setRecovery(null)}>Continue with this unsaved draft</button></div>
              </div>}
              {recovery?.kind === "compare" && <div className={styles.decision}>
                <h3>Newer saved details</h3>
                <p>Your unsaved values are above. Keeping your edits can replace changes to the same fields if you save again.</p>
                <dl className={styles.latest}>
                  <div><dt>Topic</dt><dd>{recovery.saved.topic}</dd></div>
                  <div><dt>Format</dt><dd>{recovery.saved.type ? formats[recovery.saved.type] : "No format"}</dd></div>
                  <div><dt>Language</dt><dd>{recovery.saved.language === "en" ? "English" : recovery.saved.language === "hi" ? "Hindi" : recovery.saved.language}</dd></div>
                </dl>
                <div className={styles.row}>
                  <button type="button" className="guest-quiet" onClick={() => compareWith(recovery.saved, true)}>Keep my edits</button>
                  <button type="button" className="guest-quiet" onClick={() => compareWith(recovery.saved, false)}>Use saved details</button>
                </div>
              </div>}
              <div className={styles.row}>
                <button type="submit" className="studio-primary" disabled={!edited(editor) || Boolean(recovery) || Boolean(switchTo)}
                  aria-disabled={busy !== null ? true : undefined}>{editor.base ? "Save draft details" : "Create account draft"}</button>
                {busy === "save" && <p className={styles.note} role="status">Waiting for save confirmation…</p>}
              </div>
            </form>}
          </div>
        </div>
      )}
      </section>
    </StudioFrame>
  );
}
