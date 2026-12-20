"use client";

import { useEffect, useId, useMemo, useRef, useState } from "react";

import {
  carryGuestManualCopy, getGuestProject, GuestProjectError, guestStorageMessage, manualCopyStamp, readGuestManualCopy,
  saveGuestManualCopy, type StoredManualCopy,
} from "@/browser/guest-project-store";
import { describeReleaseDownload, downloadApprovedRelease, ReleaseDownloads } from "@/browser/release-downloads";
import { ReleaseLens } from "@/browser/release-lens";
import { PublicFields, ReleasePassport } from "@/browser/release-passport";
import {
  applyManualCopyRebase, approvedPublicKit, assessManualReadiness, editorialStorageLimits, manualCopyFieldOrder, manualCopyProjection,
  planManualCopyRebase, type ManualCopyChoices, type ManualCopyField, type ManualCopyFields, type ManualCopyRebase,
} from "@/services/editorial-kit";
import type { GuestProject } from "@/services/guest-project";
import { inspectLocalReviewPhrases } from "@/services/local-review-phrases";
import { publicCopyText, type PublicCopyField } from "@/services/public-release-copy";
import type { ReleaseDownloadFormat } from "@/services/release-export";

import type { GuestStage } from "./release-steps";
import workbench from "./release-workbench.module.css";
import styles from "./guest-project-workflow.module.css";

const labels = { title: "Title", description: "Description", hashtags: "Hashtags", tags: "YouTube tags" } as const;
const findingOrder = { blocking: 0, advisory: 1, unknown: 2 } as const;
const findingLabel = { blocking: "Fix", advisory: "Review", unknown: "Not verified" } as const;
const fields = manualCopyFieldOrder;
const empty = { title: "", description: "", hashtags: "", tags: "" };
const copyOptions = [["kit", "Whole kit"], ...fields.map(field => [field, labels[field]] as const)] as const;

type Comparison = Readonly<{
  saved: StoredManualCopy | null;
  plan: ManualCopyRebase;
  choices: ManualCopyChoices;
}>;

function editable(copy: StoredManualCopy | null): ManualCopyFields {
  if (!copy) return { ...empty };
  const { title, description, hashtags, tags } = copy.draft;
  return { title, description, hashtags, tags };
}

export function GuestManualRelease({ project, initial, onDirtyChange, stage, setStage, onBusyChange }: {
  stage: GuestStage;
  setStage: (value: GuestStage) => void;
  onBusyChange: (busy: boolean) => void;
  project: GuestProject;
  initial: StoredManualCopy | null;
  onDirtyChange: (dirty: boolean) => void;
}) {
  const id = useId();
  const [base, setBase] = useState(initial);
  const [draft, setDraft] = useState(() => editable(initial));
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const [problem, setProblem] = useState("");
  const [approvalAttempted, setApprovalAttempted] = useState(false);
  const [fieldFocus, setFieldFocus] = useState<{ field: ManualCopyField; onlyIfInvalid?: boolean } | null>(null);
  const [needsLatest, setNeedsLatest] = useState(false);
  const [needsReopen, setNeedsReopen] = useState(false);
  const [copyField, setCopyField] = useState<PublicCopyField>("kit");
  const [comparison, setComparison] = useState<Comparison | null>(null);
  const [requiresFreshApproval, setRequiresFreshApproval] = useState(false);
  const [clipboard, setClipboard] = useState<string | null>(null);
  const [previewOpen, setPreviewOpen] = useState(false);
  const running = useRef(false);
  const feedback = useRef<HTMLTextAreaElement>(null);
  const editingHeading = useRef<HTMLHeadingElement>(null);
  const comparisonHeading = useRef<HTMLHeadingElement>(null);
  const comparing = comparison !== null;
  const currentFields = editable(base);
  const dirty = fields.some(field => draft[field] !== currentFields[field]);
  const earlier = Boolean(base && base.inputRevision !== project.revision);
  const readiness = useMemo(() => assessManualReadiness(draft), [draft]);
  const reviewFindings = [...readiness.findings].sort((a, b) => findingOrder[a.severity] - findingOrder[b.severity]);
  const invalidFields = fields.filter(field =>
    readiness.findings.some(finding => finding.field === field && finding.severity === "blocking"));
  const approved = base && !dirty && !earlier && !needsLatest && !comparing && !requiresFreshApproval
    ? approvedPublicKit(base.draft, base.draft.revision) : null;
  const blockedApproval = Boolean(base && !earlier && !dirty && base.draft.approvedRevision && !approved &&
    !needsLatest && !comparing && !requiresFreshApproval);
  const selectedCopy = approved && publicCopyText(approved, copyField) ? copyField : "kit";
  const resolved = comparison ? applyManualCopyRebase(comparison.plan, comparison.choices) : null;

  useEffect(() => {
    onDirtyChange(dirty);
    return () => onDirtyChange(false);
  }, [dirty, onDirtyChange]);
  useEffect(() => {
    if (!dirty) return;
    function guard(event: BeforeUnloadEvent) {
      event.preventDefault();
      event.returnValue = "";
    }
    window.addEventListener("beforeunload", guard);
    return () => window.removeEventListener("beforeunload", guard);
  }, [dirty]);
  useEffect(() => {
    if (comparing) comparisonHeading.current?.focus();
  }, [comparing]);
  useEffect(() => {
    if (!fieldFocus) return;
    // The inline explanation and aria-invalid must be committed before focus
    // moves; a finding that was fixed in the meantime must not steal focus.
    const field = document.getElementById(id + "-" + fieldFocus.field);
    if (field && (!fieldFocus.onlyIfInvalid || field.getAttribute("aria-invalid") === "true")) field.focus();
  }, [id, fieldFocus]);
  useEffect(() => {
    if (clipboard !== null) {
      feedback.current?.focus();
      feedback.current?.select();
    }
  }, [clipboard]);

  function change(field: keyof ManualCopyFields, value: string) {
    setDraft(current => ({ ...current, [field]: value }));
    setClipboard(null);
    setNotice("");
    if (!needsLatest) setProblem("");
  }

  function accept(saved: StoredManualCopy | null, reviewAgain = false) {
    setBase(saved);
    setDraft(editable(saved));
    setNeedsLatest(false);
    setNeedsReopen(false);
    setComparison(null);
    setRequiresFreshApproval(reviewAgain);
  }

  function finishComparison(message: string) {
    setComparison(null);
    setProblem("");
    setNotice(message);
    requestAnimationFrame(() => editingHeading.current?.focus());
  }

  async function operate(run: () => Promise<void>) {
    if (running.current) return;
    running.current = true;
    setBusy(true);
    onBusyChange(true);
    setNotice("");
    setProblem("");
    setClipboard(null);
    try {
      await run();
    } catch (error) {
      if (error instanceof GuestProjectError && (error.issue === "stale" || error.issue === "missing")) {
        setNeedsLatest(true);
        setProblem("The saved draft or its brief changed. Your text is still here. Check the latest copy before saving or exporting.");
      } else {
        setProblem(guestStorageMessage(error));
      }
    } finally {
      running.current = false;
      setBusy(false);
      onBusyChange(false);
    }
  }

  function save(approve: boolean) {
    if (earlier || needsLatest || comparison || (!approve && !dirty) || (approve && approved)) return;
    if (approve) {
      setApprovalAttempted(true);
      const firstInvalid = invalidFields[0];
      if (firstInvalid) {
        setProblem("");
        setNotice("");
        setStage("copy");
        setFieldFocus({ field: firstInvalid, onlyIfInvalid: true });
        return;
      }
    }
    void operate(async () => {
      const saved = await saveGuestManualCopy(project, base ? manualCopyStamp(base) : null, draft, approve);
      accept(saved);
      if (approve) requestAnimationFrame(() => document.getElementById("studio-release-copy")?.focus());
      setNotice(approve ? "" : "Saved your copy to this browser.");
    });
  }

  function carryForward() {
    if (!base || !earlier || needsLatest || comparison) return;
    void operate(async () => {
      const saved = await carryGuestManualCopy(project, manualCopyStamp(base));
      if (dirty) setBase(saved);
      else accept(saved);
      setNotice(dirty ? "Brought the saved draft forward without changing the unsaved words in this editor." :
        "Brought your saved words forward. Review and approve this revision again when ready.");
    });
  }

  function reviewLatest() {
    if (needsReopen) return;
    void operate(async () => {
      const current = await getGuestProject(project.id);
      if (!current || current.owner.id !== project.owner.id || current.revision !== project.revision) {
        setNeedsReopen(true);
        setProblem(current && current.owner.id === project.owner.id
          ? "The brief changed in another tab. Copy any unsaved words, then reopen this draft from Saved releases."
          : "This draft is no longer available here. You can still copy your unsaved words from the fields below.");
        return;
      }
      const saved = await readGuestManualCopy(project);
      if (dirty) {
        const plan = planManualCopyRebase(currentFields, draft, editable(saved));
        setComparison({ saved, plan, choices: {} });
        setNotice("Your unsaved edits are still here. Nothing has been saved.");
      } else {
        accept(saved, true);
        setNotice(saved ? "Opened the latest saved copy. Approve it here before exporting." : "There’s no saved release copy.");
      }
    });
  }

  async function currentPublicCopy() {
    if (!base || !approved) throw new GuestProjectError("stale");
    const latest = await readGuestManualCopy(project);
    if (!latest || latest.inputRevision !== project.revision || latest.draft.revision !== base.draft.revision ||
        !approvedPublicKit(latest.draft, base.draft.revision)) throw new GuestProjectError("stale");
    return latest.draft;
  }

  function copy() {
    void operate(async () => {
      const persisted = await currentPublicCopy();
      const kit = approvedPublicKit(persisted, persisted.revision);
      if (!kit) throw new GuestProjectError("stale");
      const text = publicCopyText(kit, selectedCopy);
      if (!text) return;
      try {
        await navigator.clipboard.writeText(text);
        setNotice("Copied the approved selection.");
      } catch {
        setClipboard(text);
        setNotice("Clipboard access is unavailable. Copy the selected text below.");
      }
    });
  }

  function download(format: ReleaseDownloadFormat) {
    void operate(async () => {
      const persisted = await currentPublicCopy();
      try {
        const receipt = downloadApprovedRelease(persisted, persisted.revision, format);
        if (!receipt) throw new GuestProjectError("stale");
        setNotice(describeReleaseDownload(receipt, "saved-browser"));
      } catch (error) {
        if (error instanceof GuestProjectError) throw error;
        setProblem("This browser could not start the download. You can still copy your approved words.");
      }
    });
  }

  const readOnly = busy || earlier || comparison !== null;
  const projection = stage === "review" && !approved ? manualCopyProjection(draft) : null;
  const hasReviewPhrases = Boolean(project.protectedFacts?.length);
  const phraseReview = hasReviewPhrases && projection?.success
    ? inspectLocalReviewPhrases(projection.data, project.protectedFacts) : null;
  const showWorkingPreview = stage === "copy" && previewOpen;

  function goTo(next: GuestStage) {
    setStage(next);
    requestAnimationFrame(() => document.getElementById("studio-release-copy")?.focus());
  }

  function jumpToField(field: ManualCopyField) {
    setStage("copy");
    setFieldFocus({ field });
  }

  function reviewFindingRows(findings: typeof reviewFindings) {
    return findings.map(finding => (
      <li key={finding.field + "-" + finding.code + "-" + (finding.itemIndex ?? "field")}>
        <button type="button" className={styles.findingJump} onClick={() => jumpToField(finding.field)}>
          <strong>{findingLabel[finding.severity]}:</strong>{" "}
          <span>{labels[finding.field]}</span>
          {" · "}{finding.itemIndex !== undefined && "Item " + (finding.itemIndex + 1) + ". "}{finding.message}
        </button>
      </li>
    ));
  }

  return (
    <div className={workbench.desk} data-stage={stage} data-working-preview={showWorkingPreview || undefined}>
      <section hidden={stage === "preview"} className={styles.manual} aria-labelledby={id + "-writing"}>
        <div className={stage === "copy" ? styles.manualTop : undefined}>
          <div className={stage === "review" && approved ? "sr-only" : styles.row}>
            <h3 id={id + "-writing"} ref={editingHeading} tabIndex={-1}>
              {stage === "review" ? approved ? "Ready to export" : "Check the public copy" : "Manual draft"}
            </h3>
            <p className={styles.state}>
              {comparing ? "Comparing drafts" : earlier ? "Earlier brief" : needsLatest ? "Saved copy changed" :
                busy ? "Working…" : dirty ? "Unsaved changes" : approved ? "Approved revision" :
                  base ? requiresFreshApproval ? "Ready for review" : "Saved in this browser" : "Not yet saved"}
            </p>
          </div>
          {stage === "copy" && <div className={styles.actions}>
            <button type="submit" form={id + "-copy"} className="guest-quiet" disabled={!dirty || readOnly || needsLatest}>Save draft</button>
            <button type="button" className="guest-quiet" aria-controls={id + "-working-preview"}
              aria-expanded={showWorkingPreview} disabled={busy} onClick={() => setPreviewOpen(open => !open)}>
              {showWorkingPreview ? "Hide quick preview" : "Show quick preview"}
            </button>
            <button type="button" className="studio-primary" disabled={busy || comparing}
              onClick={() => goTo(approved ? "review" : "preview")}>
              {approved ? "Open export" : "Preview & review"} <span aria-hidden="true">→</span>
            </button>
          </div>}
        </div>
        {blockedApproval && <p className={styles.note}>This saved approval needs review. Check the marked fields.</p>}
        <p role="alert" className={problem ? "guest-error" : "sr-only"}>{problem}</p>
        <p role="status" className={notice ? styles.note : "sr-only"}>{notice}</p>
        {earlier && (
          <div className={styles.decision}>
            <p>The brief changed after this copy was saved. Your words are intact; the old approval doesn’t apply.</p>
            <button type="button" className="guest-quiet" disabled={busy || needsLatest || comparison !== null} onClick={carryForward}>
              Bring copy forward
            </button>
          </div>
        )}
        {needsLatest && !needsReopen && !comparison && (
          <button type="button" className="guest-quiet" disabled={busy} onClick={reviewLatest}>Check latest saved copy</button>
        )}
        {comparison && (
          <section className={styles.decision} aria-labelledby={id + "-compare"}>
            <h4 id={id + "-compare"} ref={comparisonHeading} tabIndex={-1}>Review the two copies</h4>
            {!comparison.saved && <p>There’s no saved copy now. Keeping any of your edits will start a new draft.</p>}
            {comparison.saved && comparison.saved.inputRevision !== project.revision && (
              <p>The saved words belong to an earlier brief. Bring them forward separately before saving or approving.</p>
            )}
            <p>
              {comparison.plan.conflicts.length > 0
                ? "Choose a version for each field that changed in both copies. Other edits are kept."
                : "The edits don’t conflict. You can keep the changes from both copies."}
              {" "}Nothing is saved or approved by these choices.
            </p>
            {comparison.plan.conflicts.map(conflict => (
              <fieldset key={conflict.field} className={styles.compareField}>
                <legend>{labels[conflict.field]}</legend>
                <div className={styles.compareOptions}>
                  {(["mine", "saved"] as const).map(choice => (
                    <div key={choice}>
                      <label>
                        <input type="radio" name={id + "-compare-" + conflict.field} value={choice}
                          checked={comparison.choices[conflict.field] === choice}
                          onChange={() => setComparison(current => current
                            ? { ...current, choices: { ...current.choices, [conflict.field]: choice } } : current)} />
                        {choice === "mine" ? "Use my edit" : "Use saved text"}
                      </label>
                      <p dir="auto">{conflict[choice] || "Empty"}</p>
                    </div>
                  ))}
                </div>
              </fieldset>
            ))}
            <div className={styles.actions}>
              <button type="button" className="studio-primary" disabled={!resolved} onClick={() => {
                if (!resolved) return;
                setBase(comparison.saved);
                setDraft(resolved);
                setNeedsLatest(false);
                setRequiresFreshApproval(true);
                finishComparison("Opened the combined copy. Review it before saving or approving.");
              }}>{comparison.plan.conflicts.length > 0 ? "Use selected versions" : "Use combined copy"}</button>
              <button type="button" className="guest-quiet" onClick={() => {
                accept(comparison.saved, true);
                finishComparison(comparison.saved ? "Opened the saved copy. Approve it here before exporting." :
                  "Discarded the unsaved edits. There’s no saved copy.");
              }}>Discard my unsaved edits</button>
              <button type="button" className="guest-quiet" onClick={() => {
                finishComparison("Kept your unsaved edits. Check the saved copy again before saving or approving.");
              }}>Skip comparison for now</button>
            </div>
          </section>
        )}
        <form hidden={stage !== "copy"} id={id + "-copy"} className={styles.writingSurface} onSubmit={event => { event.preventDefault(); save(false); }}>
          <div className={styles.editorFields}>
            {fields.map(field => {
              const findings = readiness.findings.filter(item => item.field === field)
                .sort((a, b) => findingOrder[a.severity] - findingOrder[b.severity]);
              const visible = approvalAttempted || draft[field].trim() ? findings : [];
              const input = {
                id: id + "-" + field, name: field, value: draft[field], maxLength: editorialStorageLimits[field], readOnly,
                autoComplete: "off",
                "aria-describedby": id + "-" + field + "-help",
                "aria-invalid": visible.some(item => item.severity === "blocking") || undefined,
              };
              return (
                <div className={styles.field} key={field}>
                  <div className={styles.row}>
                    <label htmlFor={input.id}>{labels[field]}</label>
                    <span className={styles.count}>{field === "hashtags" ? readiness.hashtags.separate + " separate" :
                      readiness.lengths[field].codePoints + " / " + readiness.lengths[field].limit}</span>
                  </div>
                  {field === "title"
                    ? <input {...input} placeholder="Your YouTube title" type="text" onChange={event => change(field, event.currentTarget.value)} />
                    : <textarea {...input} rows={field === "description" ? 4 : 2}
                      placeholder={field === "description" ? "Introduce your release…" : field === "hashtags" ? "#YourRelease" : "One tag per line"} onChange={event => change(field, event.currentTarget.value)} />}
                  <div id={id + "-" + field + "-help"} className={styles.note}>
                    {field === "title" || field === "description" ? <span className="sr-only">
                      {field === "title" ? "Required, on one line." : "Required."}
                    </span> : field === "hashtags" ? "Optional. Separate with spaces or line breaks." : "Optional. One per line, without #."}
                    {visible.length > 0 && <ul className={styles.findings}>
                      {visible.slice(0, 3).map((finding, i) => <li key={finding.code + "-" + i}>
                        <strong>{findingLabel[finding.severity]}:</strong>{" "}
                        {finding.itemIndex !== undefined && "Item " + (finding.itemIndex + 1) + ". "}{finding.message}
                      </li>)}
                    </ul>}
                    {visible.length > 3 && <details><summary>More findings</summary><ul className={styles.findings}>
                      {visible.slice(3).map((finding, i) => <li key={finding.code + "-" + i}>
                        <strong>{findingLabel[finding.severity]}:</strong>{" "}
                        {finding.itemIndex !== undefined && "Item " + (finding.itemIndex + 1) + ". "}{finding.message}
                      </li>)}
                    </ul></details>}
                  </div>
                </div>
              );
            })}
          </div>
          {approvalAttempted && invalidFields.length > 0 && <p role="status" className={styles.note}>
            Fix the marked fields before approving.
          </p>}
          <div className={styles.actions}>
            <button type="button" className="guest-quiet" disabled={busy} onClick={() => goTo("preview")}>Preview copy</button>
            <p className={styles.note}>Save before leaving. Your draft stays in this browser.</p>
          </div>
        </form>
        {stage === "review" && !approved && (
          <section className={styles.readiness} aria-label="Before approval">
            {projection?.success && <PublicFields kit={projection.data} />}
            {reviewFindings.length > 0 && (
              <ul className={styles.findingJumps} aria-label="Readiness findings">
                {reviewFindingRows(reviewFindings.slice(0, 4))}
              </ul>
            )}
            {reviewFindings.length > 4 && <details className={styles.findingDisclosure}>
              <summary>More findings</summary>
              <ul className={styles.findingJumps}>{reviewFindingRows(reviewFindings.slice(4))}</ul>
            </details>}
            {hasReviewPhrases && <>
              <p className={styles.note}>Private phrase check looks for the same wording and capitalization. It doesn’t check paraphrases or other spoilers.</p>
              {!phraseReview && <p className={styles.note}>Fix the marked public fields before checking private phrases.</p>}
              {phraseReview?.coverage === "partial" && <p className={styles.note}>Some saved phrases couldn’t be checked. Review your private phrase list in Brief &amp; artwork.</p>}
              {phraseReview?.coverage === "complete" && !phraseReview.findings.length &&
                <p className={styles.note}>No exact match found in the public copy.</p>}
              {Boolean(phraseReview?.findings.length) && <ul className={styles.findingJumps} aria-label="Private phrase advisories">
                {phraseReview?.findings.map(({ field }) => <li key={field}>
                  <button type="button" className={styles.findingJump} onClick={() => jumpToField(field)}>
                    <strong>Review:</strong> <span>{labels[field]}</span> matches a private review phrase.
                  </button>
                </li>)}
              </ul>}
            </>}
            <p className={styles.note}>Check spoilers, claims and private details. Approval saves this revision in your browser and unlocks export.</p>
            <div className={styles.actions}>
              <button type="button" className="guest-quiet" disabled={busy} onClick={() => goTo("copy")}>Edit copy</button>
              <button type="button" className="studio-primary" disabled={readOnly || needsLatest} onClick={() => save(true)}>
                {invalidFields.length ? "Fix marked fields" : "Approve for export"}
              </button>
            </div>
          </section>
        )}
        {stage === "review" && approved && <ReleasePassport kit={approved} state="approved" actions={
          <div className={styles.actions}>
            <label className={styles.field}>
              <span>What to copy</span>
              <select disabled={busy || !approved} value={selectedCopy} onChange={event => {
                const option = copyOptions.find(([field]) => field === event.currentTarget.value);
                if (!option) return;
                setClipboard(null);
                setNotice("");
                setCopyField(option[0]);
              }}>
                {copyOptions.map(([field, label]) => (
                  <option key={field} value={field} disabled={Boolean(approved && !publicCopyText(approved, field))}>{label}</option>
                ))}
              </select>
            </label>
            <button type="button" disabled={busy || !approved} className="guest-quiet" onClick={copy}>Copy approved selection</button>
            <ReleaseDownloads formats={["txt", "markdown", "json"]} disabled={busy || !approved} onDownload={download} />
          </div>
        } />}
        {stage === "review" && approved && clipboard !== null && <label className={styles.field}>Copy the approved selection manually
          <textarea ref={feedback} value={clipboard} readOnly rows={5} />
        </label>}
      </section>
      <div className={workbench.preview} id={id + "-working-preview"} hidden={stage !== "preview" && !showWorkingPreview}>
        {(stage === "preview" || showWorkingPreview) && <ReleaseLens
          key={[stage, project.id, project.revision, project.artwork?.id, earlier, needsLatest].join(":")}
          scope={project} artworkId={project.artwork?.retention === "keep-resized" ? project.artwork.id : null}
          title={draft.title} hashtags={draft.hashtags} description={draft.description} stale={earlier || needsLatest || comparison !== null} />}
        {stage === "preview" && <div className={workbench.actions}>
          <button type="button" className="guest-quiet" disabled={busy} onClick={() => goTo("copy")}>Edit copy</button>
          <button type="button" className="studio-primary" disabled={busy} onClick={() => goTo("review")}>
            {approved ? "Open export" : "Review kit"} →
          </button>
        </div>}
      </div>
    </div>
  );
}
