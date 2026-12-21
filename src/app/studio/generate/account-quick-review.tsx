"use client";

import Link from "next/link";
import { useEffect, useId, useMemo, useRef, useState, type ReactNode } from "react";

import { saveApprovedCopyAsBrowserDraft } from "@/browser/guest-project-create-storage";
import { describeReleaseDownload, downloadApprovedRelease, ReleaseDownloads } from "@/browser/release-downloads";
import { ReleaseSteps, type KitStage } from "@/browser/release-steps";
import { ReleasePreview } from "@/browser/release-preview";
import copySurface from "@/browser/release-copy-surface.module.css";
import { StudioCopyToast, useStudioCopyToast } from "@/browser/studio-micro-feedback";
import { TitleAudition } from "@/browser/title-audition";
import audition from "@/browser/title-audition.module.css";
import workbench from "@/browser/release-workbench.module.css";
import presentation from "@/browser/studio-review-surface.module.css";
import { ReleasePassport, PublicFields } from "@/browser/release-passport";
import {
  approvedPublicKit, assessEditorialReadiness, editorialProjection, editorialStorageLimits, initialEditorialDraft,
  type EditorialFields, type GeneratedKit, type ManualCopyFields,
} from "@/services/editorial-kit";
import { publicCopyFieldNames, publicCopyText, type PublicCopyField } from "@/services/public-release-copy";

import styles from "./account-quick.module.css";
import approval from "./account-approval.module.css";

const fields = ["title", "description", "hashtags", "tags"] as const;
type ReviewField = (typeof fields)[number];
type ReviewStage = Exclude<KitStage, "titles">;
type ApprovalCheck = ReturnType<typeof editorialProjection>;
const copyOptions = [
  ["kit", "Entire public kit"], ["title", "Selected title"],
  ["description", "Description"], ["hashtags", "Hashtags"], ["tags", "YouTube tags"],
] as const satisfies readonly [PublicCopyField, string][];

function fieldMessages(check: ApprovalCheck | null, field: ReviewField) {
  if (!check || check.success) return [];
  return [...new Set(check.error.issues.flatMap(issue => {
    if (issue.path[0] !== field) return [];
    const entry = issue.path[1];
    return [typeof entry === "number" ? `Item ${entry + 1}. ${issue.message}` : issue.message];
  }))];
}

function FieldIssues({ id, messages }: { id: string; messages: readonly string[] }) {
  if (!messages.length) return null;
  const more = messages.length - 3;
  return (
    <div className={approval.issues} id={id}>
      <ul role="list">{messages.slice(0, 3).map(message => <li key={message}>{message}</li>)}</ul>
      {more > 0 && <p>{more} more {more === 1 ? "issue" : "issues"} in this field</p>}
    </div>
  );
}

function MetadataChips({ field, value, guidance, onEdit }: {
  field: "hashtags" | "tags"; value: string; onEdit: (text: string) => void;
  guidance: { id: string; "aria-invalid": boolean | undefined; "aria-describedby": string | undefined };
}) {
  const input = useRef<HTMLTextAreaElement>(null);
  const [editing, setEditing] = useState(false);
  const hash = field === "hashtags";
  const items = value.split(hash ? /\s+/u : /\r?\n/u).map(item => item.trim()).filter(Boolean);
  const expanded = editing || guidance["aria-invalid"] || !items.length;
  return <div className={copySurface.tokens}>
    {!expanded && <>
      {items.map((item, index) => <button key={index} type="button" className={copySurface.token}
        data-hash={hash} aria-label={"Remove " + item} onClick={() => {
          const next = items.filter((_, i) => i !== index);
          onEdit(next.join(hash ? " " : "\n"));
          if (!next.length) input.current?.focus();
          else if (index === next.length) input.current?.parentElement?.querySelectorAll("button")[index - 1]?.focus();
        }}>{item}<span aria-hidden="true">×</span></button>)}
      <button type="button" className={copySurface.add} onClick={() => {
        input.current?.focus();
        input.current?.setSelectionRange(value.length, value.length);
      }} aria-label={hash ? "Edit hashtags" : "Edit YouTube tags"}>+ Edit</button>
    </>}
    <textarea ref={input} {...guidance} rows={3} value={value}
      className={expanded ? copySurface.raw : "sr-only"} maxLength={editorialStorageLimits[field]}
      onFocus={() => setEditing(true)} onBlur={() => setEditing(false)}
      onChange={event => onEdit(event.currentTarget.value)}
      onPaste={event => {
        const text = event.clipboardData.getData("text/plain");
        if (!text.includes(",")) return;
        event.preventDefault();
        const target = event.currentTarget;
        const insertion = text.split(",").map(item => item.trim()).join(hash ? " " : "\n");
        const next = value.slice(0, target.selectionStart) + insertion + value.slice(target.selectionEnd);
        if (next.length <= editorialStorageLimits[field]) onEdit(next);
      }} />
  </div>;
}

type InlineQuickReview = {
  stage: "copy" | "review";
  onStageChange: (stage: "copy" | "review", focus?: boolean) => void;
  onCopySummary: (copy: ManualCopyFields) => void;
  artwork?: ReactNode;
};

export function AccountQuickReview({ kit, inline }: { kit: GeneratedKit; inline?: InlineQuickReview }) {
  const prefix = useId();
  const [standaloneStage, setStage] = useState<ReviewStage>("copy");
  const stage = inline?.stage ?? standaloneStage;
  const heading = useRef<HTMLHeadingElement>(null);
  function navigate(value: ReviewStage) {
    if (inline) {
      inline.onStageChange(value === "preview" ? "review" : value);
      return;
    }
    setStage(value);
    requestAnimationFrame(() => heading.current?.focus());
  }
  const [{ draft, hadApproval }, setReview] = useState(() => ({ draft: initialEditorialDraft(kit), hadApproval: false }));
  const reportCopy = inline?.onCopySummary;
  const selectedTitle = draft.titles[draft.selectedTitle];
  useEffect(() => {
    if (stage === "review") reportCopy?.({
      title: selectedTitle, description: draft.description, hashtags: draft.hashtags, tags: draft.tags,
    });
  }, [stage, reportCopy, selectedTitle, draft.description, draft.hashtags, draft.tags]);
  const [attempted, setAttempted] = useState(false);
  const [status, setStatus] = useState("");
  const copyToast = useStudioCopyToast();
  const downloadPanel = useRef<HTMLDetailsElement>(null);
  const [copyField, setCopyField] = useState<PublicCopyField>("kit");
  const [manualCopy, setManualCopy] = useState<{ revision: string; field: PublicCopyField; text: string } | null>(null);
  const actionSequence = useRef(0);
  const saveOperation = useRef<string | null>(null);
  const copiedRevisions = useRef(new Set<string>());
  const [savingRevision, setSavingRevision] = useState<string | null>(null);
  const [failedRevision, setFailedRevision] = useState<string | null>(null);
  const [savedCopies, setSavedCopies] = useState<ReadonlyMap<string, string>>(() => new Map());
  const savedCopyId = savedCopies.get(draft.revision);
  const kitForExport = approvedPublicKit(draft, draft.revision);
  const check = useMemo(() => attempted && draft.approvedRevision !== draft.revision ? editorialProjection(draft) : null, [attempted, draft]);
  const problems = {
    title: fieldMessages(check, "title"),
    description: fieldMessages(check, "description"),
    hashtags: fieldMessages(check, "hashtags"),
    tags: fieldMessages(check, "tags"),
  };

  function fieldId(field: ReviewField) {
    return prefix + "-" + field;
  }

  function guidanceFor(field: ReviewField) {
    return {
      id: fieldId(field),
      "aria-invalid": problems[field].length ? true : undefined,
      "aria-describedby": [
        inline && field === "tags" ? fieldId(field) + "-hint" : "",
        problems[field].length ? fieldId(field) + "-issues" : "",
      ].filter(Boolean).join(" ") || undefined,
    };
  }

  function clearActionFeedback() {
    actionSequence.current += 1;
    setStatus("");
    setManualCopy(null);
    copyToast.clear();
  }

  function edit(patch: Partial<EditorialFields>) {
    const revision = crypto.randomUUID();
    setReview(current => ({
      ...current, draft: { ...current.draft, ...patch, revision, approvedRevision: null },
    }));
    clearActionFeedback();
  }

  function approve() {
    if (kitForExport) return;
    const projection = check ?? editorialProjection(draft);
    if (!projection.success) {
      setAttempted(true);
      if (inline) inline.onStageChange("copy", false);
      else setStage("copy");
      const first = fields.find(field => projection.error.issues.some(issue => issue.path[0] === field));
      requestAnimationFrame(() => document.getElementById(first ? fieldId(first) : prefix + "-approval-help")?.focus());
      return;
    }
    clearActionFeedback();
    requestAnimationFrame(() => heading.current?.focus());
    setReview(current => current.draft.revision === draft.revision
      ? { hadApproval: true, draft: { ...current.draft, approvedRevision: current.draft.revision } }
      : current);
  }

  async function copy() {
    if (!kitForExport) return;
    clearActionFeedback();
    const sequence = actionSequence.current;
    const field = copyField;
    const text = publicCopyText(kitForExport, field);
    if (!text) {
      setStatus("There is no " + publicCopyFieldNames[field] + " text to copy in this revision");
      return;
    }
    try {
      await navigator.clipboard.writeText(text);
      if (sequence !== actionSequence.current) return;
      if (field === "title" || field === "description") copyToast.show(field);
      else setStatus("Copied " + publicCopyFieldNames[field]);
    } catch {
      if (sequence !== actionSequence.current) return;
      setManualCopy({ revision: draft.revision, field, text });
      setStatus("Copy the approved " + publicCopyFieldNames[field] + " from the field below");
    }
  }

  async function saveDeviceCopy() {
    const revision = draft.revision;
    if (!kitForExport || saveOperation.current || copiedRevisions.current.has(revision)) return;
    saveOperation.current = revision;
    setSavingRevision(revision);
    setFailedRevision(null);
    try {
      const local = await saveApprovedCopyAsBrowserDraft(draft);
      copiedRevisions.current.add(revision);
      setSavedCopies(previous => new Map(previous).set(revision, local.id));
    } catch {
      setFailedRevision(revision);
    } finally {
      saveOperation.current = null;
      setSavingRevision(null);
    }
  }

  const formIssue = check && !check.success && fields.every(field => problems[field].length === 0);

  const projection = stage === "review" ? editorialProjection(draft) : null;
  const readiness = useMemo(() => assessEditorialReadiness(draft), [draft]);
  function count(field: ReviewField) {
    return field === "hashtags" ? readiness.hashtags.separate + " separate" :
      readiness.lengths[field].codePoints + " / " + readiness.lengths[field].limit;
  }

  const exactFields = kitForExport ?? (projection?.success ? projection.data : null);
  const leadCheck = readiness.findings.find(finding => finding.severity === "blocking")?.message ?? kit.warnings[0];
  const reviewNotes = [...new Set([...kit.warnings, ...readiness.findings.slice(0, 5).map(finding => finding.message)])]
    .filter(note => note !== leadCheck);
  function closeDownloads() {
    if (!downloadPanel.current?.open) return;
    downloadPanel.current.open = false;
    downloadPanel.current.querySelector("summary")?.focus();
  }
  const downloads = <ReleaseDownloads formats={["txt", "markdown", "json"]} disabled={!kitForExport} onDownload={format => {
          closeDownloads();
          clearActionFeedback();
          try {
            const receipt = downloadApprovedRelease(draft, draft.revision, format);
            setStatus(receipt
              ? describeReleaseDownload(receipt, "current-tab")
              : "Approve the current revision before downloading");
          } catch {
            setStatus("This browser could not start the download. You can still copy the approved kit.");
          }
        }} />;
  const exportActions = (
    <div className={inline ? presentation.exportControls : approval.copyActions}>
      <label className={styles.field}>
        <span className={inline ? "sr-only" : undefined}>What to copy</span>
        <select value={copyField} disabled={!kitForExport} onChange={event => {
          const option = copyOptions.find(([field]) => field === event.currentTarget.value);
          if (!option) return;
          clearActionFeedback();
          setCopyField(option[0]);
        }}>
          {copyOptions.map(([field, label]) => <option key={field} value={field}>{label}</option>)}
        </select>
      </label>
      <div className={inline ? presentation.exportButtons : styles.actions}>
        <button type="button" className={inline ? "studio-primary " + presentation.copyPrimary : undefined}
          disabled={!kitForExport} onClick={() => void copy()}>
          Copy {publicCopyFieldNames[copyField]}
        </button>
        {inline ? <details ref={downloadPanel} className={presentation.downloads}
          onKeyDown={event => { if (event.key === "Escape") closeDownloads(); }}
          onBlur={event => {
            if (event.relatedTarget && !event.currentTarget.contains(event.relatedTarget)) event.currentTarget.open = false;
          }}>
          <summary>Download</summary>
          <div>{downloads}</div>
        </details> : downloads}
      </div>
    </div>
  );

  return (
    <section className={styles.review + " " + audition.review} aria-label="Edit and approve this release"
      data-studio-inline-copy={inline && stage === "copy" ? "" : undefined}>
      <StudioCopyToast field={copyToast.field} />
      {!inline && <ReleaseSteps steps={["copy", "preview", "review"]} current={stage} onChange={navigate} />}
      <div className={styles.reviewHeading}>
        <h2 ref={heading} tabIndex={-1} className={inline && stage === "copy" ? "sr-only" : undefined}>
          {stage === "copy" ? inline ? "Choose a title and refine your copy" : "Find the right words." : stage === "preview" ? "Preview" :
            kitForExport ? "Ready to export" : "Review your kit"}
        </h2>
        {(!inline || stage === "copy") && <span>{kitForExport ? "Approved" : hadApproval ? "Approval cleared" : "Draft"} · This tab only</span>}
      </div>
      <div className={inline ? copySurface.choices : undefined} hidden={stage !== "copy"}>
        <TitleAudition options={kit.titles.map(({ strategy, text, rationale }) => ({
          strategy, title: draft.titles[strategy], rationale: draft.titles[strategy] === text ? rationale : null,
        }))}
          selected={draft.selectedTitle}
          embedded={Boolean(inline)}
          onSelect={strategy => { if (draft.selectedTitle !== strategy) edit({ selectedTitle: strategy }); }}
        />
      </div>
      <div className={workbench.desk + " " + audition.desk + (inline ? " " + copySurface.editDesk : "")} data-stage={stage}>
        {stage === "copy" && <div className={inline ? copySurface.surface : styles.writing + " " + audition.copyPanel}>
          {inline && <h3 className={copySurface.editorHeading}>Release copy</h3>}
          {!inline && <header className={audition.copyHeader}>
            <p>YouTube release kit</p>
            <h3>Release copy</h3>
          </header>}
          <div className={inline ? copySurface.surface : audition.copyBody}>
            <div className={inline ? copySurface.document : audition.copyMain}>
              <div className={inline ? copySurface.field + " " + copySurface.title : styles.field}>
                <div className={styles.measure}><label htmlFor={fieldId("title")}>Selected title</label><span>{count("title")}</span></div>
                {inline ? <textarea {...guidanceFor("title")} rows={2} dir="auto" value={selectedTitle}
                  maxLength={editorialStorageLimits.title} onChange={event =>
                    edit({ titles: { ...draft.titles, [draft.selectedTitle]: event.currentTarget.value.replace(/[\r\n]+/gu, " ") } })} /> :
                <input {...guidanceFor("title")} value={draft.titles[draft.selectedTitle]}
                  maxLength={editorialStorageLimits.title} onChange={event =>
                    edit({ titles: { ...draft.titles, [draft.selectedTitle]: event.currentTarget.value } })} />}
                <FieldIssues id={fieldId("title") + "-issues"} messages={problems.title} />
              </div>
              <div className={inline ? copySurface.field + " " + copySurface.description : styles.field}>
                <div className={styles.measure}><label htmlFor={fieldId("description")}>Description</label><span>{count("description")}</span></div>
                <textarea {...guidanceFor("description")} rows={inline ? 3 : 6} value={draft.description} maxLength={editorialStorageLimits.description}
                  onChange={event => edit({ description: event.currentTarget.value })} />
                <FieldIssues id={fieldId("description") + "-issues"} messages={problems.description} />
              </div>
            </div>
            <div className={inline ? copySurface.metadata : styles.options + " " + audition.copyMeta}
              role={inline ? "group" : undefined} aria-labelledby={inline ? prefix + "-metadata" : undefined}>
              {inline && <h3 id={prefix + "-metadata"} className={copySurface.metadataHeading}>Metadata</h3>}
              <div className={inline ? copySurface.field : styles.field}>
                <div className={styles.measure}><label htmlFor={fieldId("hashtags")}>Hashtags</label><span>{count("hashtags")}</span></div>
                {inline ? <MetadataChips field="hashtags" value={draft.hashtags} guidance={guidanceFor("hashtags")}
                  onEdit={value => edit({ hashtags: value })} /> :
                <textarea {...guidanceFor("hashtags")} rows={3} value={draft.hashtags} maxLength={editorialStorageLimits.hashtags}
                  onChange={event => edit({ hashtags: event.currentTarget.value })} />}
                <FieldIssues id={fieldId("hashtags") + "-issues"} messages={problems.hashtags} />
              </div>
              <div className={inline ? copySurface.field : styles.field}>
                {inline ? <div className={styles.measure}>
                  <label htmlFor={fieldId("tags")}>YouTube tags</label>
                  <span><span id={fieldId("tags") + "-hint"}>One per line</span> · {count("tags")}</span>
                </div> : <div className={styles.measure}>
                  <label htmlFor={fieldId("tags")}>YouTube tags (one per line)</label><span>{count("tags")}</span>
                </div>}
                {inline ? <MetadataChips field="tags" value={draft.tags} guidance={guidanceFor("tags")}
                  onEdit={value => edit({ tags: value })} /> :
                <textarea {...guidanceFor("tags")} rows={3} value={draft.tags} maxLength={editorialStorageLimits.tags}
                  onChange={event => edit({ tags: event.currentTarget.value })} />}
                <FieldIssues id={fieldId("tags") + "-issues"} messages={problems.tags} />
              </div>
            </div>
          </div>
          <div className={inline ? copySurface.actions : audition.copyFooter}>
            {!inline && <p>Approve the current revision to unlock copy and export.</p>}
            <button type="button" className="studio-primary" onClick={() => navigate("preview")}>
              {inline ? "Review & export" : "Preview & review"} <span aria-hidden="true">→</span>
            </button>
          </div>
          {formIssue && <p tabIndex={-1} id={prefix + "-approval-help"}>Review the four public fields and try again.</p>}
        </div>}
        {inline && (
          <section className={presentation.surface} hidden={stage !== "review"}
            aria-label={kitForExport ? "Release Passport" : "Review your release"}>
            <ReleasePreview embedded title={selectedTitle} description={draft.description} hashtags={draft.hashtags}
              artwork={inline.artwork} />
            {exactFields && <details className={presentation.reference}>
              <summary>Exact export fields</summary>
              <PublicFields kit={exactFields} />
            </details>}
            {!kitForExport && leadCheck && <p className={presentation.check} dir="auto">{leadCheck}</p>}
            {!kitForExport && reviewNotes.length > 0 && <details className={presentation.reference}>
              <summary>{leadCheck ? "Other checks before export" : "Checks before export"} ({reviewNotes.length})</summary>
              <ul role="list">{reviewNotes.map(note => <li key={note} dir="auto">{note}</li>)}</ul>
            </details>}
            <div className={presentation.decision}>
              <p role={kitForExport ? "status" : undefined}>
                {kitForExport ? "Approved in this tab" : hadApproval
                  ? "Your edits cleared approval. Check the copy before exporting again."
                  : "Check claims, credits and spoilers before approving."}
              </p>
              <div className={presentation.actions}>
                <button type="button" className="guest-quiet" onClick={() => navigate("copy")}>Edit copy</button>
                {!kitForExport && <button type="button" className="studio-primary" onClick={approve}>
                  {projection?.success ? "Approve for export" : "Fix marked fields"}
                </button>}
              </div>
              {kitForExport && exportActions}
            </div>
          </section>
        )}
        {!inline && stage === "review" && !kitForExport && <div className={approval.decision}>
          {projection?.success && <PublicFields kit={projection.data} />}
          {kit.warnings.map((warning, index) => <p key={index} dir="auto">{warning}</p>)}
          {readiness.findings.slice(0, 5).map((finding, index) => <p key={index}>{finding.message}</p>)}
          <p>Check claims, credits and spoilers. Approval unlocks copy and download for this revision in this tab.</p>
          <div className={styles.actions}>
            <button type="button" className="guest-quiet" onClick={() => navigate("copy")}>Edit copy</button>
            <button type="button" className="studio-primary" onClick={approve}>
              {projection?.success ? "Approve for export" : "Fix marked fields"}
            </button>
          </div>
        </div>}
        {stage === "review" && kitForExport && <div>
          {!inline && <ReleasePassport transient kit={kitForExport} state="approved" actions={exportActions} />}
          <section className={approval.deviceCopy} aria-label="Save a browser draft">
            <p>Save only the four public fields on this device. This copy stays approved for export until you edit it or change its brief.</p>
            <div className={styles.actions}>
              <button type="button" className="guest-quiet" aria-disabled={savingRevision !== null || Boolean(savedCopyId)}
                onClick={() => void saveDeviceCopy()}>
                {savingRevision === draft.revision ? "Saving copy…" : savedCopyId ? "Saved to this device" : "Save a copy to this device"}
              </button>
              {savedCopyId && (
                <Link className="guest-text-link" href={"/studio/project/" + savedCopyId} prefetch={false}
                  target="_blank" rel="noopener noreferrer">
                  Open browser draft<span className="sr-only"> (opens in a new tab)</span>
                </Link>
              )}
            </div>
            <p className={failedRevision === draft.revision ? approval.saveFailure : "sr-only"} role="status">
              {savedCopyId ? "Browser draft saved and approved for export." :
                failedRevision === draft.revision ? "This browser could not save the draft. Your copy is still available in this tab; try again." : ""}
            </p>
          </section>
          <p className={styles.status} role="status">{status}</p>
          {manualCopy?.revision === draft.revision && kitForExport && <label className={styles.field}>
            <span>Copy approved {publicCopyFieldNames[manualCopy.field]} manually</span><textarea value={manualCopy.text} readOnly rows={5} />
          </label>}
        </div>}
        {!inline && <div className={workbench.preview + " " + audition.preview} hidden={stage === "copy"}>
          <ReleasePreview title={selectedTitle} description={draft.description} hashtags={draft.hashtags} />
          {stage === "preview" && <div className={workbench.actions}>
            <button type="button" className="guest-quiet" onClick={() => navigate("copy")}>Edit copy</button>
            <button type="button" className="studio-primary" onClick={() => navigate("review")}>Review kit →</button>
          </div>}
        </div>}
      </div>
    </section>
  );
}
