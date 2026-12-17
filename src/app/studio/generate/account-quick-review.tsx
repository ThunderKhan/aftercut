"use client";

import { useId, useState } from "react";

import { downloadApprovedRelease, downloadLabels, ReleaseDownloads } from "@/browser/release-downloads";
import { ReleasePassport } from "@/browser/release-passport";
import {
  approvedPublicKit, editorialProjection, editorialStorageLimits, initialEditorialDraft, serializePublicKit,
  type EditorialFields, type GeneratedKit,
} from "@/services/editorial-kit";

import styles from "./account-quick.module.css";

export function AccountQuickReview({ kit }: { kit: GeneratedKit }) {
  const prefix = useId();
  const [draft, setDraft] = useState(() => initialEditorialDraft(kit));
  const [hadApproval, setHadApproval] = useState(false);
  const [status, setStatus] = useState("");
  const [manualCopy, setManualCopy] = useState<{ revision: string; text: string } | null>(null);
  const kitForExport = approvedPublicKit(draft, draft.revision);

  function edit(patch: Partial<EditorialFields>) {
    setDraft(current => ({ ...current, ...patch, revision: crypto.randomUUID(), approvedRevision: null }));
    setStatus("");
    setManualCopy(null);
  }

  function approve() {
    const check = editorialProjection(draft);
    if (!check.success) {
      setStatus(check.error.issues[0]?.message ?? "Check the release fields before approving.");
      return;
    }
    setHadApproval(true);
    setDraft(current => ({ ...current, approvedRevision: current.revision }));
    setStatus("Approved for copy and download in this tab");
  }

  async function copy() {
    if (!kitForExport) return;
    const text = serializePublicKit(kitForExport);
    try {
      await navigator.clipboard.writeText(text);
      setStatus("Approved release copied");
    } catch {
      setManualCopy({ revision: draft.revision, text });
      setStatus("Copy the approved text from the field below");
    }
  }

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
      <label className={styles.field}>
        <span>Selected title</span>
        <input value={draft.titles[draft.selectedTitle]} maxLength={editorialStorageLimits.title} onChange={event =>
          edit({ titles: { ...draft.titles, [draft.selectedTitle]: event.currentTarget.value } })} />
      </label>
      <label className={styles.field}>
        <span>Description</span>
        <textarea rows={6} value={draft.description} maxLength={editorialStorageLimits.description}
          onChange={event => edit({ description: event.currentTarget.value })} />
      </label>
      <div className={styles.options}>
        <label className={styles.field}>
          <span>Hashtags</span>
          <textarea rows={4} value={draft.hashtags} maxLength={editorialStorageLimits.hashtags}
            onChange={event => edit({ hashtags: event.currentTarget.value })} />
        </label>
        <label className={styles.field}>
          <span>YouTube tags (one per line)</span>
          <textarea rows={4} value={draft.tags} maxLength={editorialStorageLimits.tags}
            onChange={event => edit({ tags: event.currentTarget.value })} />
        </label>
      </div>
      <div className={styles.actions}>
        <button type="button" className="studio-primary" disabled={kitForExport !== null} onClick={approve}>Approve revision</button>
      </div>
      <ReleasePassport transient kit={kitForExport} state={kitForExport ? "approved" : hadApproval ? "changed" : "draft"} actions={
        <div className={styles.actions}>
          <button type="button" disabled={!kitForExport} onClick={() => void copy()}>Copy public kit</button>
          <ReleaseDownloads formats={["txt", "markdown", "json"]} disabled={!kitForExport} onDownload={format => {
            try {
              setStatus(downloadApprovedRelease(draft, draft.revision, format) ? downloadLabels[format] + " download requested" : "Approve the current revision before downloading");
            } catch {
              setStatus("This browser could not start the download. You can still copy the approved kit.");
            }
          }} />
        </div>
      } />
      <p className={styles.status} role="status">{status}</p>
      {manualCopy?.revision === draft.revision && kitForExport && <label className={styles.field}>
        <span>Copy approved text manually</span><textarea value={manualCopy.text} readOnly rows={5} />
      </label>}
    </section>
  );
}
