"use client";

import { useEffect, useId, useMemo, useRef, useState } from "react";

import {
  getGuestEditorial, getGuestEditorEdition, GuestProjectError, guestStorageMessage, saveGuestEditorial,
  setGuestSectionLock, type GuestEditorialScope, type GuestEditorEdition,
} from "@/browser/guest-project-store";
import {
  approvedPublicKit, assessEditorialReadiness, editorialProjection, editorialStorageLimits,
  reconcileEditorialFields,
  type EditorialDraft, type EditorialFields, type GeneratedKit,
} from "@/services/editorial-kit";

import { describeReleaseDownload, downloadApprovedRelease, ReleaseDownloads } from "@/browser/release-downloads";
import { ReleaseLens } from "@/browser/release-lens";
import { ReleasePassport } from "@/browser/release-passport";
import type { GuestProject } from "@/services/guest-project";
import { releaseSectionLabels, type ReleaseSection } from "@/services/generation/section-change";
import type { LengthMeasurement, ReadinessField, ReadinessFinding } from "@/services/release-readiness";
import type { ReleaseDownloadFormat } from "@/services/release-export";
import { publicCopyFieldNames as names, publicCopyText, type PublicCopyField as CopyField } from "@/services/public-release-copy";

import styles from "./editorial-kit.module.css";

type PendingReconciliation = ReturnType<typeof reconcileEditorialFields> & { latest: GuestEditorEdition };
const lockSections = Object.keys(releaseSectionLabels) as ReleaseSection[];

const severityLabels = {
  blocking: "Fix before approval", advisory: "Worth reviewing", unknown: "Not verified",
} as const;

function localCount(measurement: LengthMeasurement): string {
  const { limit, utf16Units, codePoints, graphemeClusters } = measurement;
  if (graphemeClusters === utf16Units) return `${utf16Units} locally counted; reference limit ${limit}.`;
  if (graphemeClusters === null) return `${codePoints} code points, ${utf16Units} UTF-16 units; reference limit ${limit}.`;
  return `${graphemeClusters}–${utf16Units} across local counts; reference limit ${limit}.`;
}

function Findings({ id, items }: { id: string; items: ReadinessFinding[] }) {
  if (items.length === 0) return null;
  const order = { blocking: 0, advisory: 1, unknown: 2 };
  const ordered = [...items].sort((a, b) => order[a.severity] - order[b.severity]);

  function listEntries(values: ReadinessFinding[]) {
    return values.map((item, i) => (
      <li key={i}><strong>{severityLabels[item.severity]}:</strong>{" "}
        {item.itemIndex !== undefined && `Item ${item.itemIndex + 1}. `}{item.message}
      </li>
    ));
  }

  return (
    <div className={styles.findings}>
      <ul id={id} role="list">{listEntries(ordered.slice(0, 3))}</ul>
      {items.length > 3 && <details>
        <summary>Show {items.length - 3} more findings</summary>
        <ul role="list">{listEntries(ordered.slice(3))}</ul>
      </details>}
    </div>
  );
}

function editable(draft: EditorialDraft): EditorialFields {
  const { selectedTitle, titles, description, hashtags, tags } = draft;
  return { selectedTitle, titles, description, hashtags, tags };
}

export function GuestEditorialKit({ project, kit }: {
  project: GuestEditorialScope & Pick<GuestProject, "artwork">;
  kit: GeneratedKit;
}) {
  const prefix = useId();
  const { id, owner: { id: ownerId }, revision } = project;
  const scope = useMemo<GuestEditorialScope>(() => ({
    id, owner: { scope: "guest", id: ownerId }, revision,
  }), [id, ownerId, revision]);
  const [draft, setDraft] = useState<EditorialDraft | null>(null);
  const [savedDraft, setSavedDraft] = useState<EditorialDraft | null>(null);
  const [locks, setLocks] = useState<readonly ReleaseSection[]>([]);
  const [reconciliation, setReconciliation] = useState<PendingReconciliation | null>(null);
  const [busy, setBusy] = useState(false);
  const [hadApproval, setHadApproval] = useState(false);
  const [supersededRevision, setSupersededRevision] = useState<string | null>(null);
  const [problem, setProblem] = useState("");
  const [notice, setNotice] = useState("");
  const [manual, setManual] = useState<{ field: CopyField; text: string } | null>(null);
  const working = useRef(false);
  const manualInput = useRef<HTMLTextAreaElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const conflictHeading = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    let active = true;
    getGuestEditorEdition(scope, kit.id).then(
      ({ draft, locks }) => {
        if (!active) return;
        setDraft(draft);
        setSavedDraft(draft);
        setLocks(locks);
        setHadApproval(approvedPublicKit(draft, draft.revision) !== null);
        setSupersededRevision(null);
      },
      error => { if (active) setProblem(guestStorageMessage(error)); },
    );
    return () => { active = false; };
  }, [scope, kit.id]);

  useEffect(() => {
    if (reconciliation) conflictHeading.current?.focus();
  }, [reconciliation]);

  useEffect(() => {
    if (!manual) return;
    manualInput.current?.focus();
    manualInput.current?.select();
  }, [manual]);

  const readiness = useMemo(() => draft ? assessEditorialReadiness(draft) : null, [draft]);
  if (!draft || !readiness || !savedDraft) return problem ? <p role="alert">{problem}</p> : <p role="status">Opening the editor…</p>;

  const current = draft;
  const base = savedDraft;
  const savedRevision = base.revision;
  const dirty = current.revision !== savedRevision;
  const stale = supersededRevision === savedRevision;
  const approvedKit = dirty || stale ? null : approvedPublicKit(current, current.revision);
  const isApproved = approvedKit !== null;
  const needsReview = !dirty && !stale && current.approvedRevision === current.revision && !isApproved;
  const fields: Record<ReadinessField, string> = {
    title: prefix + "-selected-title",
    description: prefix + "-description",
    hashtags: prefix + "-hashtags",
    tags: prefix + "-tags",
  };
  const findings: Record<ReadinessField, ReadinessFinding[]> = { title: [], description: [], hashtags: [], tags: [] };
  for (const item of readiness.findings) findings[item.field].push(item);
  function describedBy(field: ReadinessField) {
    const id = fields[field];
    return id + "-hint" + (findings[field].length ? " " + id + "-findings" : "");
  }
  function fieldFindings(field: ReadinessField) {
    return <Findings id={fields[field] + "-findings"} items={findings[field]} />;
  }
  function isInvalid(field: ReadinessField) {
    return findings[field].some(item => item.severity === "blocking");
  }
  const blocking = readiness.findings.filter(item => item.severity === "blocking").length;
  const advisory = readiness.findings.filter(item => item.severity === "advisory").length;
  const unknown = readiness.findings.length - blocking - advisory;

  function change(patch: Partial<EditorialFields>) {
    if (working.current) return;
    setDraft({ ...current, ...patch, revision: crypto.randomUUID(), approvedRevision: null });
    setReconciliation(null);
    setProblem("");
    setNotice("");
    setManual(null);
  }

  function markSavedRevisionChanged(error: unknown) {
    if (error instanceof GuestProjectError && (error.issue === "stale" || error.issue === "missing")) {
      setSupersededRevision(savedRevision);
      return true;
    }
    return false;
  }

  function adoptLatest({ draft: latest, locks }: GuestEditorEdition, edits?: EditorialFields) {
    setDraft(edits ? { ...latest, ...edits, revision: crypto.randomUUID(), approvedRevision: null } : latest);
    setSavedDraft(latest);
    setLocks(locks);
    setSupersededRevision(null);
    setReconciliation(null);
    setHadApproval(previous => previous || approvedPublicKit(latest, latest.revision) !== null);
    setProblem("");
    setNotice(edits ? "Your edits are now based on the latest saved revision. Review and save or approve again." :
      "Loaded the latest saved revision.");
    heading.current?.focus({ preventScroll: true });
  }

  async function reviewLatest() {
    if (working.current || !stale) return;
    working.current = true;
    setBusy(true);
    setProblem("");
    setNotice("");
    try {
      // The existing store checks this exact guest, project input revision and kit ID.
      const latest = await getGuestEditorEdition(scope, kit.id);
      if (!dirty) {
        adoptLatest(latest);
        return;
      }
      const next = reconcileEditorialFields(base, current, latest.draft);
      if (next.conflicts.length > 0) setReconciliation({ ...next, latest });
      else adoptLatest(latest, next.fields);
    } catch (error) {
      setProblem(error instanceof GuestProjectError && (error.issue === "stale" || error.issue === "missing")
        ? "This release kit is no longer current. Any unsaved edits are still here and can’t be merged into a different kit."
        : guestStorageMessage(error));
    } finally {
      working.current = false;
      setBusy(false);
    }
  }

  async function toggleSectionLock(section: ReleaseSection, locked: boolean) {
    if (working.current || dirty || stale || locks.includes(section) === locked) return;
    working.current = true;
    setBusy(true);
    setProblem("");
    setNotice("");
    setManual(null);
    try {
      const next = await setGuestSectionLock(scope, kit.id, savedRevision, section, locked);
      setDraft(next.draft);
      setSavedDraft(next.draft);
      setLocks(next.locks);
      setNotice((locked ? "Locked: " : "Unlocked: ") + releaseSectionLabels[section] +
        (isApproved ? ". Approve this revision again before copying or downloading." : "."));
    } catch (error) {
      setProblem(markSavedRevisionChanged(error)
        ? "The saved revision changed. Review it before changing locks."
        : guestStorageMessage(error));
    } finally {
      working.current = false;
      setBusy(false);
    }
  }

  async function save(approve: boolean) {
    if (working.current || stale || (approve ? isApproved : !dirty)) return;
    if (approve) {
      const result = editorialProjection(current);
      if (!result.success) {
        const first = Object.values(findings).flat().find(item => item.severity === "blocking");
        setProblem(first ? "Before approval: " + first.message : "Check the listed fields before approving.");
        if (first) document.getElementById(fields[first.field])?.focus();
        return;
      }
    }
    working.current = true;
    setBusy(true);
    setProblem("");
    setNotice("");
    setManual(null);
    try {
      const next = await saveGuestEditorial(scope, kit.id, savedRevision, editable(current), approve);
      setDraft(next);
      setSavedDraft(next);
      if (approve) setHadApproval(true);
      setNotice(approve ? "Saved and approved this revision. Copy is now available." : "Saved edits to this browser.");
    } catch (error) {
      setProblem(markSavedRevisionChanged(error)
        ? "The saved revision changed. Review it without closing this editor."
        : guestStorageMessage(error) + " Unsaved edits are still in the editor.");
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
      const persisted = await getGuestEditorial(scope, kit.id);
      const approved = approvedPublicKit(persisted, current.revision);
      if (!approved) {
        setSupersededRevision(savedRevision);
        setProblem("The saved revision changed. Review it before copying.");
        return;
      }
      const text = publicCopyText(approved, field);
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
      const persisted = await getGuestEditorial(scope, kit.id);
      try {
        const receipt = downloadApprovedRelease(persisted, current.revision, format);
        if (!receipt) {
          setSupersededRevision(savedRevision);
          setProblem("The saved revision changed. Review it before downloading.");
          return;
        }
        setNotice(describeReleaseDownload(receipt, "saved-browser"));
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
          <h3 id={prefix + "-title"} ref={heading} tabIndex={-1}>Make it yours.</h3>
        </div>
        <p className={styles.badge}>{isApproved ? "Approved revision" : stale ? "Saved revision changed" : dirty ? "Unsaved edits" : needsReview ? "Approval needs review" : "Draft revision"}</p>
      </header>
      <p>Choose a title angle and edit the public release text. Save edits before leaving this page.</p>
      {stale && (
        <section className={styles.conflict} aria-labelledby={prefix + "-conflict"}>
          <h4 id={prefix + "-conflict"} ref={conflictHeading} tabIndex={-1}>
            {reconciliation ? "Some fields changed in both drafts" : "The saved revision changed"}
          </h4>
          {reconciliation ? (
            <>
              <p>Your edits are still in the editor. Review the saved values below before choosing. Nothing is saved or approved by keeping your edits.</p>
              <dl>
                {reconciliation.conflicts.map(({ field, savedValue }) => (
                  <div key={field}><dt>{field}</dt><dd>{savedValue || "Empty"}</dd></div>
                ))}
              </dl>
              <div className={styles.actions}>
                <button type="button" disabled={busy} onClick={() => adoptLatest(reconciliation.latest, reconciliation.fields)}>
                  Keep my edits where they conflict
                </button>
                <button type="button" disabled={busy} onClick={() => adoptLatest(reconciliation.latest)}>
                  Discard my unsaved edits and load saved
                </button>
              </div>
            </>
          ) : (
            <>
              <p>Review the saved revision here, without leaving this draft. Changes to different fields can be kept together.</p>
              <button type="button" disabled={busy} onClick={() => void reviewLatest()}>Review latest saved revision</button>
            </>
          )}
        </section>
      )}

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
                <small>{current.titles[title.strategy] === title.text ? title.rationale : "Edited title"}</small>
              </span>
            </label>
          ))}
        </div>
      </fieldset>

      <div className={styles.field}>
        <div><label htmlFor={fields.title}>Selected title</label>{copyButton("title")}</div>
        <input id={fields.title} value={current.titles[current.selectedTitle]}
          maxLength={editorialStorageLimits.title} disabled={busy} aria-invalid={isInvalid("title")} aria-describedby={describedBy("title")}
          onChange={event => change({ titles: { ...current.titles, [current.selectedTitle]: event.currentTarget.value } })} />
        <small id={fields.title + "-hint"}>Required, on one line. {localCount(readiness.lengths.title)}</small>
        {fieldFindings("title")}
      </div>
      <div className={styles.field}>
        <div><label htmlFor={fields.description}>Description</label>{copyButton("description")}</div>
        <textarea id={fields.description} value={current.description}
          maxLength={editorialStorageLimits.description} rows={6} disabled={busy} aria-invalid={isInvalid("description")} aria-describedby={describedBy("description")}
          onChange={event => change({ description: event.currentTarget.value })} />
        <small id={fields.description + "-hint"}>Required. {localCount(readiness.lengths.description)}</small>
        {fieldFindings("description")}
      </div>
      <div className={styles.columns}>
        <div className={styles.field}>
          <div><label htmlFor={fields.hashtags}>Hashtags</label>{copyButton("hashtags")}</div>
          <textarea id={fields.hashtags} value={current.hashtags} maxLength={editorialStorageLimits.hashtags}
            rows={4} disabled={busy} aria-invalid={isInvalid("hashtags")} aria-describedby={describedBy("hashtags")}
            onChange={event => change({ hashtags: event.currentTarget.value })} />
          <small id={fields.hashtags + "-hint"}>Use one # per entry, separated by spaces or new lines. {readiness.hashtags.separate} separate; {readiness.hashtags.inlineTotal} locally counted in the title and description.</small>
          {fieldFindings("hashtags")}
        </div>
        <div className={styles.field}>
          <div><label htmlFor={fields.tags}>YouTube tags</label>{copyButton("tags")}</div>
          <textarea id={fields.tags} value={current.tags} maxLength={editorialStorageLimits.tags}
            rows={4} disabled={busy} aria-invalid={isInvalid("tags")} aria-describedby={describedBy("tags")}
            onChange={event => change({ tags: event.currentTarget.value })} />
          <small id={fields.tags + "-hint"}>One per line, without #. {localCount(readiness.lengths.tags)}</small>
          {fieldFindings("tags")}
        </div>
      </div>

      <fieldset className={styles.locks} aria-describedby={prefix + "-lock-help"}>
        <legend>Keep when replacing this sample</legend>
        <p id={prefix + "-lock-help"}>
          Keep the last saved copy of each checked field when you build a new guest sample after changing inputs.
          You can still edit these fields here. Changing a lock clears approval.
          {dirty && " Save edits before changing locks."}
          {stale && " Review the saved revision before changing locks."}
        </p>
        <div>
          {lockSections.map(section => (
            <label key={section}>
              <input type="checkbox" checked={locks.includes(section)} aria-disabled={busy || dirty || stale}
                onChange={event => void toggleSectionLock(section, event.currentTarget.checked)} />
              {releaseSectionLabels[section]}
            </label>
          ))}
        </div>
      </fieldset>

      <ReleaseLens
        key={[ownerId, id, revision, kit.id, project.artwork?.id, stale].join(":")}
        scope={scope}
        artworkId={project.artwork?.retention === "keep-resized" ? project.artwork.id : null}
        title={current.titles[current.selectedTitle]}
        description={current.description}
        stale={stale}
      />

      <section className={styles.readiness} aria-labelledby={prefix + "-readiness"}>
        <h4 id={prefix + "-readiness"}>Release readiness</h4>
        <p id={prefix + "-readiness-status"}>
          {readiness.canApprove ? "No blocking local findings." : `Fix ${blocking} blocking ${blocking === 1 ? "finding" : "findings"} before approving.`}{advisory > 0 && ` ${advisory} to review.`}{unknown > 0 && ` ${unknown} not verified.`}
        </p>
        <p>These are local checks, not YouTube acceptance or a spoiler review. Approval saves only this revision; editing clears it.</p>
      </section>
      <div className={styles.actions}>
        <button type="button" disabled={busy || stale || !dirty} onClick={() => void save(false)}>Save edits</button>
        <button type="button" disabled={busy || stale || isApproved} className={styles.approve}
          aria-describedby={prefix + "-readiness-status"} onClick={() => void save(true)}>Approve revision</button>
      </div>
      <ReleasePassport kit={approvedKit} state={isApproved ? "approved" : stale ? "stale" : needsReview ? "blocked" : hadApproval ? "changed" : "draft"} actions={
        <div className={styles.actions}>
          {copyButton("kit")}
          <ReleaseDownloads formats={["txt", "markdown", "json"]} disabled={busy || !isApproved}
            onDownload={format => void download(format)} />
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
