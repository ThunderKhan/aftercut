"use client";

import type { ReactNode } from "react";
import { editorialStorageLimits, manualCopyFieldOrder, type ManualCopyField, type ManualCopyFields } from "@/services/editorial-kit";
import styles from "./guest-project-create.module.css";

const fieldLabels: Record<ManualCopyField, string> = {
  title: "Title", description: "Description", hashtags: "Hashtags", tags: "YouTube tags",
};

export function BriefManualStage({ stage, copy, onFieldChange, onBack, onReview, saveOptions, saveAction, saving }: {
  stage: "copy" | "review";
  copy: ManualCopyFields;
  onFieldChange: (field: ManualCopyField, value: string) => void;
  onBack: () => void;
  onReview: () => void;
  saveOptions: ReactNode;
  saveAction: ReactNode;
  saving: boolean;
}) {
  if (stage === "copy") return (
    <section className={styles.manualStage} aria-label="Write your release copy">
      <p className={styles.stageLead}>Write your own release copy. Nothing is sent to a model.</p>
      <div className={styles.manualFields}>
        {manualCopyFieldOrder.map(field => (
          <label className={styles.field} key={field}>
            <span>{fieldLabels[field]}</span>
            {field === "description"
              ? <textarea dir="auto" rows={4} value={copy[field]} maxLength={editorialStorageLimits[field]}
                  onChange={event => onFieldChange(field, event.currentTarget.value)} />
              : <input dir="auto" type="text" value={copy[field]} maxLength={editorialStorageLimits[field]}
                  onChange={event => onFieldChange(field, event.currentTarget.value)} />}
          </label>
        ))}
      </div>
      <div className={styles.stageActions}>
        <button type="button" className={styles.quietLink} onClick={onBack}>Back to brief</button>
        <button type="button" className="studio-primary" onClick={onReview}>Review &amp; export</button>
      </div>
    </section>
  );

  const written = manualCopyFieldOrder.filter(field => copy[field].trim());
  return (
    <section className={styles.manualStage} aria-label="Review and save this draft">
      <p className={styles.stageLead}>Save first, then approve and export your copy.</p>
      <div className={styles.manualCopyPreview}>
        <h2>Your copy</h2>
        {written.length ? (
          <dl>{written.map(field => <div key={field}>
            <dt>{fieldLabels[field]}</dt><dd dir="auto">{copy[field]}</dd>
          </div>)}</dl>
        ) : <p className={styles.muted}>No copy yet. You can still save this draft.</p>}
      </div>
      {saveOptions}
      <div className={styles.stageActions}>
        <button type="button" className={styles.quietLink} disabled={saving} onClick={onBack}>Back to titles &amp; copy</button>
        {saveAction}
      </div>
    </section>
  );
}
