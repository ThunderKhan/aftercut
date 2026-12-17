"use client";

import { useEffect, useId, useRef, useState } from "react";

import {
  getGuestEditorial, GuestProjectError, guestStorageMessage, saveGuestEditorial, type GuestEditorialScope,
} from "@/browser/guest-project-store";
import {
  approvedPublicKit, editorialProjection, serializePublicKit,
  type EditorialDraft, type EditorialFields, type GeneratedKit, type PublicKit,
} from "@/services/editorial-kit";

import { downloadApprovedRelease, ReleaseDownloads } from "@/browser/release-downloads";
import { ReleasePassport } from "@/browser/release-passport";
import type { ReleaseDownloadFormat } from "@/services/release-export";

import styles from "./editorial-kit.module.css";

type CopyField = keyof PublicKit | "kit";
const names: Record<CopyField, string> = {
  title: "title", description: "description", hashtags: "hashtags", tags: "YouTube tags", kit: "public kit",
};

function textFor(kit: PublicKit, field: CopyField): string {
  switch (field) {
    case "kit": return serializePublicKit(kit);
    case "hashtags": return kit.hashtags.join(" ");
    case "tags": return kit.tags.join(", ");
    default: return kit[field];
  }
}

function editable(draft: EditorialDraft): EditorialFields {
  const { selectedTitle, titles, description, hashtags, tags } = draft;
  return { selectedTitle, titles, description, hashtags, tags };
}

export function GuestEditorialKit({ project, kit }: { project: GuestEditorialScope; kit: GeneratedKit }) {
  const prefix = useId();
  const [draft, setDraft] = useState<EditorialDraft | null>(null);
  const [savedRevision, setSavedRevision] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [hadApproval, setHadApproval] = useState(false);
  const [supersededRevision, setSupersededRevision] = useState<string | null>(null);
  const [problem, setProblem] = useState("");
  const [notice, setNotice] = useState("");
  const [manual, setManual] = useState<{ field: CopyField; text: string } | null>(null);
  const working = useRef(false);
  const manualInput = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    let active = true;
    getGuestEditorial(project, kit.id).then(
      value => {
        if (!active) return;
        setDraft(value);
        setSavedRevision(value.revision);
        setHadApproval(approvedPublicKit(value, value.revision) !== null);
        setSupersededRevision(null);
      },
      error => { if (active) setProblem(guestStorageMessage(error)); },
    );
    return () => { active = false; };
  }, [project, kit.id]);

  useEffect(() => {
    if (!manual) return;
    manualInput.current?.focus();
    manualInput.current?.select();
  }, [manual]);

  if (!draft) return problem ? <p role="alert">{problem}</p> : <p role="status">Opening the editor…</p>;

  const current = draft;
  const dirty = current.revision !== savedRevision;
  const stale = savedRevision !== null && supersededRevision === savedRevision;
  const approvedKit = dirty || stale ? null : approvedPublicKit(current, current.revision);
  const isApproved = approvedKit !== null;

  function change(patch: Partial<EditorialFields>) {
    if (working.current) return;
    setDraft({ ...current, ...patch, revision: crypto.randomUUID(), approvedRevision: null });
    setProblem("");
    setNotice("");
    setManual(null);
  }

  function markSavedRevisionChanged(error: unknown) {
    if (error instanceof GuestProjectError && (error.issue === "stale" || error.issue === "missing")) {
      setSupersededRevision(savedRevision);
    }
  }

  async function save(approve: boolean) {
    if (working.current || savedRevision === null || stale || (approve ? isApproved : !dirty)) return;
    if (approve) {
      const result = editorialProjection(current);
      if (!result.success) {
        const issues = [...new Set(result.error.issues.map(issue => issue.path[0] as keyof PublicKit))];
        const fields = issues.map(key => names[key] ?? "release text").join(", ");
        setProblem("Check " + fields + " before approving. Keep the fields within their stated limits and remove angle brackets.");
        return;
      }
    }
    working.current = true;
    setBusy(true);
    setProblem("");
    setNotice("");
    setManual(null);
    try {
      const next = await saveGuestEditorial(project, kit.id, savedRevision, editable(current), approve);
      setDraft(next);
      setSavedRevision(next.revision);
      if (approve) setHadApproval(true);
      setNotice(approve ? "Saved and approved this revision. Copy is now available." : "Saved edits to this browser.");
    } catch (error) {
      markSavedRevisionChanged(error);
      setProblem(guestStorageMessage(error) + " Unsaved edits are still in the editor.");
    } finally {
      working.current = false;
      setBusy(false);
    }
  }

  async function copy(field: CopyField) {
    if (working.current || !isApproved) return;
    working.current = true;
    setBusy(true);
    setManual(null);
    setProblem("");
    setNotice("");
    try {
      const persisted = await getGuestEditorial(project, kit.id);
      const approved = approvedPublicKit(persisted, current.revision);
      if (!approved) {
        setSupersededRevision(savedRevision);
        setProblem("The saved revision changed. Reopen the project and approve it before copying.");
        return;
      }
      const text = textFor(approved, field);
      if (!text) {
        setNotice("There is no " + names[field] + " text to copy.");
        return;
      }
      try {
        await navigator.clipboard.writeText(text);
        setNotice("Copied " + names[field] + ".");
      } catch {
        setManual({ field, text });
        setNotice("Clipboard access is unavailable. Copy the selected text manually.");
      }
    } catch (error) {
      markSavedRevisionChanged(error);
      setProblem(guestStorageMessage(error));
    } finally {
      working.current = false;
      setBusy(false);
    }
  }

  async function download(format: ReleaseDownloadFormat) {
    if (working.current || !isApproved) return;
    working.current = true;
    setBusy(true);
    setManual(null);
    setProblem("");
    setNotice("");
    try {
      const persisted = await getGuestEditorial(project, kit.id);
      try {
        if (!downloadApprovedRelease(persisted, current.revision, format)) {
          setSupersededRevision(savedRevision);
          setProblem("The saved revision changed. Reopen the project and approve it before downloading.");
          return;
        }
        setNotice(format === "txt" ? "TXT download requested." : "Markdown download requested.");
      } catch {
        setProblem("This browser could not start the download. You can still copy the approved kit.");
      }
    } catch (error) {
      markSavedRevisionChanged(error);
      setProblem(guestStorageMessage(error));
    } finally {
      working.current = false;
      setBusy(false);
    }
  }

  function copyButton(field: CopyField) {
    return <button type="button" onClick={() => void copy(field)} disabled={busy || !isApproved}>Copy {names[field]}</button>;
  }

  return (
    <section className={styles.editor} aria-labelledby={prefix + "-title"}>
      <header className={styles.heading}>
        <div>
          <p className={styles.eyebrow}>Editorial review</p>
          <h3 id={prefix + "-title"}>Make it yours.</h3>
        </div>
        <p className={styles.badge}>{isApproved ? "Approved revision" : stale ? "Saved revision changed" : dirty ? "Unsaved edits" : "Draft revision"}</p>
      </header>
      <p>Choose a title angle and edit the public release text. Save edits before leaving this page.</p>

      <fieldset disabled={busy} className={styles.strategies}>
        <legend>Title strategy</legend>
        <div className={styles.cards}>
          {kit.titles.map(title => (
            <label key={title.strategy} className={styles.card}>
              <input type="radio" name={prefix + "-strategy"} value={title.strategy}
                checked={current.selectedTitle === title.strategy}
                onChange={() => change({ selectedTitle: title.strategy })} />
              <span>
                <strong>{title.strategy}</strong>
                <span>{current.titles[title.strategy] || "Untitled"}</span>
                <small>{title.rationale}</small>
              </span>
            </label>
          ))}
        </div>
      </fieldset>

      <div className={styles.field}>
        <div><label htmlFor={prefix + "-selected-title"}>Selected title</label>{copyButton("title")}</div>
        <input id={prefix + "-selected-title"} value={current.titles[current.selectedTitle]}
          maxLength={100} disabled={busy} aria-describedby={prefix + "-title-limit"}
          onChange={event => change({ titles: { ...current.titles, [current.selectedTitle]: event.currentTarget.value } })} />
        <small id={prefix + "-title-limit"}>Required. Up to 100 characters.</small>
      </div>
      <div className={styles.field}>
        <div><label htmlFor={prefix + "-description"}>Description</label>{copyButton("description")}</div>
        <textarea id={prefix + "-description"} value={current.description}
          maxLength={5000} rows={6} disabled={busy} aria-describedby={prefix + "-description-limit"}
          onChange={event => change({ description: event.currentTarget.value })} />
        <small id={prefix + "-description-limit"}>Required. Up to 5,000 characters.</small>
      </div>
      <div className={styles.columns}>
        <div className={styles.field}>
          <div><label htmlFor={prefix + "-hashtags"}>Hashtags</label>{copyButton("hashtags")}</div>
          <textarea id={prefix + "-hashtags"} value={current.hashtags} maxLength={2000}
            rows={4} disabled={busy} aria-describedby={prefix + "-hashtag-hint"}
            onChange={event => change({ hashtags: event.currentTarget.value })} />
          <small id={prefix + "-hashtag-hint"}>Up to 60. Start each with # and separate with spaces or new lines.</small>
        </div>
        <div className={styles.field}>
          <div><label htmlFor={prefix + "-tags"}>YouTube tags</label>{copyButton("tags")}</div>
          <textarea id={prefix + "-tags"} value={current.tags} maxLength={2000}
            rows={4} disabled={busy} aria-describedby={prefix + "-tag-hint"}
            onChange={event => change({ tags: event.currentTarget.value })} />
          <small id={prefix + "-tag-hint"}>One per line, without #. Up to 100 characters per tag and 500 total.</small>
        </div>
      </div>

      <p>Approval saves this exact revision. Editing any field clears approval until you approve again.</p>
      <div className={styles.actions}>
        <button type="button" disabled={busy || stale || !dirty} onClick={() => void save(false)}>Save edits</button>
        <button type="button" disabled={busy || stale || isApproved} className={styles.approve}
          onClick={() => void save(true)}>Approve revision</button>
      </div>
      <ReleasePassport kit={approvedKit} state={isApproved ? "approved" : stale ? "stale" : hadApproval ? "changed" : "draft"} actions={
        <div className={styles.actions}>
          {copyButton("kit")}
          <ReleaseDownloads disabled={busy || !isApproved} onDownload={format => void download(format)} />
        </div>
      } />
      <p role="status" className={!notice ? "sr-only" : undefined}>{notice}</p>
      {problem && <p role="alert">{problem}</p>}
      {manual && (
        <div className={styles.field}>
          <label htmlFor={prefix + "-manual"}>Copy {names[manual.field]} manually</label>
          <textarea id={prefix + "-manual"} rows={6} ref={manualInput} value={manual.text} readOnly />
        </div>
      )}
    </section>
  );
}
