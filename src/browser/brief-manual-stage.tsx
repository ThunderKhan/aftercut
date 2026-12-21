"use client";

import { useId, type ReactNode } from "react";
import { editorialStorageLimits, manualCopyFieldOrder, type ManualCopyField, type ManualCopyFields } from "@/services/editorial-kit";
import styles from "./guest-project-create.module.css";
import { MetadataChips } from "./metadata-chips";
import { ReleasePreview } from "./release-preview";
import presentation from "./studio-review-surface.module.css";
import copySurface from "./release-copy-surface.module.css";

const fieldLabels: Record<ManualCopyField, string> = {
  title: "Title", description: "Description", hashtags: "Hashtags", tags: "YouTube tags",
};

export function BriefManualStage({ stage, copy, canReview, artwork, onFieldChange, onReview, onEdit, saveOptions, saveAction }: {
  stage: "copy" | "review";
  copy: ManualCopyFields;
  canReview: boolean;
  artwork?: ReactNode;
  onFieldChange: (field: ManualCopyField, value: string) => void;
  onReview: () => void;
  onEdit: () => void;
  saveOptions: ReactNode;
  saveAction: ReactNode;
}) {
  const tagsHint = useId();
  if (stage === "copy") {
    const input = (field: ManualCopyField) => {
      const id = tagsHint + "-" + field;
      return <div key={field} className={copySurface.field + (field === "title" ? " " + copySurface.title :
        field === "description" ? " " + copySurface.description : "")}>
        <label htmlFor={id}>{fieldLabels[field]}</label>
        {field === "tags" || field === "hashtags" ?
          <MetadataChips field={field} value={copy[field]} onEdit={value => onFieldChange(field, value)}
            guidance={{ id, "aria-invalid": undefined, "aria-describedby": field === "tags" ? tagsHint : undefined }} /> :
          <textarea id={id} dir="auto" rows={field === "title" ? 2 : 4}
            placeholder={field === "title" ? "Write a title" : "Write a description"}
            value={copy[field]} maxLength={editorialStorageLimits[field]}
            onChange={event => onFieldChange(field, field === "title" ?
              event.currentTarget.value.replace(/[\r\n]+/gu, " ") : event.currentTarget.value)} />}
        {field === "tags" && <span className="sr-only" id={tagsHint}>One tag per line</span>}
      </div>;
    };
    return (
      <section className={copySurface.surface} aria-label="Write your release copy">
        <h2 className={copySurface.editorHeading}>Release copy</h2>
        <p className={styles.stageLead}>Write your own release copy. Nothing is sent to a model.</p>
        <div className={copySurface.document}>{input("title")}{input("description")}</div>
        <div className={copySurface.metadata} role="group" aria-label="Metadata">
          <h2 className={copySurface.metadataHeading}>Metadata</h2>
          {input("hashtags")}{input("tags")}
        </div>
        <div className={styles.manualActions}>
          {!canReview && <p className={styles.muted}>Add copy, a brief or a file to continue.</p>}
          <button type="button" className="studio-primary" disabled={!canReview} onClick={onReview}>Review &amp; export</button>
        </div>
      </section>
    );
  }

  const hasCopy = manualCopyFieldOrder.some(field => copy[field].trim());
  const hasPreview = Boolean(copy.title.trim() || copy.description.trim() || copy.hashtags.trim() || artwork);
  return (
    <section className={presentation.surface} aria-label="Review and save this draft">
      {hasPreview ? <ReleasePreview embedded title={copy.title} description={copy.description} hashtags={copy.hashtags} artwork={artwork} /> :
        <div className={styles.draftOnly}>
          <h2>Save your work in progress</h2>
          <p>Return to Titles &amp; copy to write the release, or save the draft to finish later.</p>
        </div>}
      {copy.tags.trim() && <dl className={presentation.metadata}>
        <dt>YouTube tags</dt><dd dir="auto">{copy.tags}</dd>
      </dl>}
      <div className={presentation.decision} data-kind="manual">
        {hasCopy && <p>Save locally to continue to approval and export.</p>}
        {saveOptions}
        <div className={presentation.actions}>
          <button type="button" className="guest-quiet" onClick={onEdit}>Edit copy</button>
          {saveAction}
        </div>
      </div>
    </section>
  );
}
