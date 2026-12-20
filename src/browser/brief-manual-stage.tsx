"use client";

import { useId, type ReactNode } from "react";
import { editorialStorageLimits, manualCopyFieldOrder, type ManualCopyField, type ManualCopyFields } from "@/services/editorial-kit";
import styles from "./guest-project-create.module.css";
import { ReleasePreview } from "./release-preview";
import presentation from "./studio-review-surface.module.css";
import copySurface from "./release-copy-surface.module.css";

const fieldLabels: Record<ManualCopyField, string> = {
  title: "Title", description: "Description", hashtags: "Hashtags", tags: "YouTube tags",
};

export function BriefManualStage({ stage, copy, artwork, onFieldChange, onReview, onEdit, saveOptions, saveAction }: {
  stage: "copy" | "review";
  copy: ManualCopyFields;
  artwork?: ReactNode;
  onFieldChange: (field: ManualCopyField, value: string) => void;
  onReview: () => void;
  onEdit: () => void;
  saveOptions: ReactNode;
  saveAction: ReactNode;
}) {
  const tagsHint = useId();
  if (stage === "copy") {
    const input = (field: ManualCopyField) => (
      <label className={copySurface.field + (field === "title" ? " " + copySurface.title :
        field === "description" ? " " + copySurface.description : "")} key={field}>
        <span>{fieldLabels[field]}</span>
        {field === "description" || field === "tags"
          ? <textarea dir="auto" rows={field === "description" ? 3 : 1}
              placeholder={field === "description" ? "Write a description" : "One per line"}
              aria-describedby={field === "tags" ? tagsHint : undefined}
              value={copy[field]} maxLength={editorialStorageLimits[field]}
              onChange={event => onFieldChange(field, event.currentTarget.value)} />
          : <input dir="auto" type="text" placeholder={field === "title" ? "Write a title" : undefined} value={copy[field]}
              maxLength={editorialStorageLimits[field]} onChange={event => onFieldChange(field, event.currentTarget.value)} />}
        {field === "tags" && <span className="sr-only" id={tagsHint} aria-hidden="true">One tag per line</span>}
      </label>
    );
    return (
      <section className={copySurface.surface} aria-label="Write your release copy">
        <p className={styles.stageLead}>Write your own release copy. Nothing is sent to a model.</p>
        <div className={copySurface.document}>{input("title")}{input("description")}</div>
        <div className={copySurface.metadata} role="group" aria-label="Metadata">
          <h2 className={copySurface.metadataHeading}>Metadata</h2>
          {input("hashtags")}{input("tags")}
        </div>
        <div className={copySurface.actions}>
          <button type="button" className="studio-primary" onClick={onReview}>Review &amp; export</button>
        </div>
      </section>
    );
  }

  const hasCopy = manualCopyFieldOrder.some(field => copy[field].trim());
  return (
    <section className={presentation.surface} aria-label="Review and save this draft">
      <ReleasePreview embedded title={copy.title} description={copy.description} hashtags={copy.hashtags} artwork={artwork} />
      {copy.tags.trim() && <dl className={presentation.metadata}>
        <dt>YouTube tags</dt><dd dir="auto">{copy.tags}</dd>
      </dl>}
      {!hasCopy && <p className={styles.muted}>No copy yet. You can still save this draft.</p>}
      <div className={presentation.decision} data-kind="manual">
        <p>Save this draft in your browser before approving it for export.</p>
        {saveOptions}
        <div className={presentation.actions}>
          <button type="button" className="guest-quiet" onClick={onEdit}>Edit copy</button>
          {saveAction}
        </div>
      </div>
    </section>
  );
}
