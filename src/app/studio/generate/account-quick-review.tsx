"use client";

import { useId, useMemo, useRef, useState } from "react";

import { describeReleaseDownload, downloadApprovedRelease, ReleaseDownloads } from "@/browser/release-downloads";
import { ReleasePassport } from "@/browser/release-passport";
import {
  approvedPublicKit, editorialProjection, editorialStorageLimits, initialEditorialDraft,
  type EditorialFields, type GeneratedKit,
} from "@/services/editorial-kit";
import { publicCopyFieldNames, publicCopyText, type PublicCopyField } from "@/services/public-release-copy";

import styles from "./account-quick.module.css";
import approval from "./account-approval.module.css";

const fields = ["title", "description", "hashtags", "tags"] as const;
type ReviewField = (typeof fields)[number];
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

export function AccountQuickReview({ kit }: { kit: GeneratedKit }) {
  const prefix = useId();
  const [{ draft, hadApproval }, setReview] = useState(() => ({ draft: initialEditorialDraft(kit), hadApproval: false }));
  const [attempted, setAttempted] = useState(false);
  const [status, setStatus] = useState("");
  const [copyField, setCopyField] = useState<PublicCopyField>("kit");
  const [manualCopy, setManualCopy] = useState<{ revision: string; field: PublicCopyField; text: string } | null>(null);
  const actionSequence = useRef(0);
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
      "aria-describedby": problems[field].length ? fieldId(field) + "-issues" : undefined,
    };
  }

  function clearActionFeedback() {
    actionSequence.current += 1;
    setStatus("");
    setManualCopy(null);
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
      const first = fields.find(field => projection.error.issues.some(issue => issue.path[0] === field));
      requestAnimationFrame(() => document.getElementById(first ? fieldId(first) : prefix + "-approval-help")?.focus());
      return;
    }
    clearActionFeedback();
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
      if (sequence === actionSequence.current) setStatus("Copied " + publicCopyFieldNames[field]);
    } catch {
      if (sequence !== actionSequence.current) return;
      setManualCopy({ revision: draft.revision, field, text });
      setStatus("Copy the approved " + publicCopyFieldNames[field] + " from the field below");
    }
  }

  const formIssue = check && !check.success && fields.every(field => problems[field].length === 0);

  return (
    <section className={styles.review} aria-label="Edit and approve this release">
      <label className={styles.field} htmlFor={prefix + "-strategy"}>
        <span>Title strategy</span>
        <select id={prefix + "-strategy"} value={draft.selectedTitle} onChange={event => {
          const choice = kit.titles.find(item => item.strategy === event.currentTarget.value);
          if (choice) edit({ selectedTitle: choice.strategy });
        }}>
          {kit.titles.map(({ strategy }, index) => <option key={strategy} value={strategy}>{index + 1}. {strategy}</option>)}
        </select>
      </label>
      <div className={styles.field}>
        <label htmlFor={fieldId("title")}>Selected title</label>
        <input {...guidanceFor("title")} value={draft.titles[draft.selectedTitle]}
          maxLength={editorialStorageLimits.title} onChange={event =>
            edit({ titles: { ...draft.titles, [draft.selectedTitle]: event.currentTarget.value } })} />
        <FieldIssues id={fieldId("title") + "-issues"} messages={problems.title} />
      </div>
      <div className={styles.field}>
        <label htmlFor={fieldId("description")}>Description</label>
        <textarea {...guidanceFor("description")} rows={6} value={draft.description} maxLength={editorialStorageLimits.description}
          onChange={event => edit({ description: event.currentTarget.value })} />
        <FieldIssues id={fieldId("description") + "-issues"} messages={problems.description} />
      </div>
      <div className={styles.options}>
        <div className={styles.field}>
          <label htmlFor={fieldId("hashtags")}>Hashtags</label>
          <textarea {...guidanceFor("hashtags")} rows={4} value={draft.hashtags} maxLength={editorialStorageLimits.hashtags}
            onChange={event => edit({ hashtags: event.currentTarget.value })} />
          <FieldIssues id={fieldId("hashtags") + "-issues"} messages={problems.hashtags} />
        </div>
        <div className={styles.field}>
          <label htmlFor={fieldId("tags")}>YouTube tags (one per line)</label>
          <textarea {...guidanceFor("tags")} rows={4} value={draft.tags} maxLength={editorialStorageLimits.tags}
            onChange={event => edit({ tags: event.currentTarget.value })} />
          <FieldIssues id={fieldId("tags") + "-issues"} messages={problems.tags} />
        </div>
      </div>
      <div className={approval.decision}>
        <p id={prefix + "-approval-help"} tabIndex={formIssue ? -1 : undefined}>
          {formIssue
            ? "This revision can’t be approved yet. Review the four public fields and try again."
            : "Approval unlocks copy and download for this revision in this tab. It does not publish anything."}
        </p>
        <div className={styles.actions}>
          <button type="button" className={"studio-primary " + approval.primary} aria-disabled={kitForExport ? true : undefined}
            aria-describedby={prefix + "-approval-help"} onClick={approve}>Approve for export</button>
        </div>
      </div>
      <ReleasePassport transient kit={kitForExport} state={kitForExport ? "approved" : hadApproval ? "changed" : "draft"} actions={
        <div className={approval.copyActions}>
          <label className={styles.field}>
            <span>What to copy</span>
            <select value={copyField} disabled={!kitForExport} onChange={event => {
              const option = copyOptions.find(([field]) => field === event.currentTarget.value);
              if (!option) return;
              clearActionFeedback();
              setCopyField(option[0]);
            }}>
              {copyOptions.map(([field, label]) => <option key={field} value={field}>{label}</option>)}
            </select>
          </label>
          <div className={styles.actions}>
            <button type="button" disabled={!kitForExport} onClick={() => void copy()}>
              Copy {publicCopyFieldNames[copyField]}
            </button>
            <ReleaseDownloads formats={["txt", "markdown", "json"]} disabled={!kitForExport} onDownload={format => {
              clearActionFeedback();
              try {
                const receipt = downloadApprovedRelease(draft, draft.revision, format);
                setStatus(receipt
                  ? describeReleaseDownload(receipt, "current-tab")
                  : "Approve the current revision before downloading");
              } catch {
                setStatus("This browser could not start the download. You can still copy the approved kit.");
              }
            }} />
          </div>
        </div>
      } />
      <p className={styles.status} role="status">{status}</p>
      {manualCopy?.revision === draft.revision && kitForExport && <label className={styles.field}>
        <span>Copy approved {publicCopyFieldNames[manualCopy.field]} manually</span><textarea value={manualCopy.text} readOnly rows={5} />
      </label>}
    </section>
  );
}
