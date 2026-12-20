"use client";

import { useId, useState, type ReactNode } from "react";

import styles from "./release-lens.module.css";

export function ReleasePreview({ title, description, hashtags = "", artwork, controls, embedded = false }: {
  title: string;
  description: string;
  hashtags?: string;
  artwork?: ReactNode;
  controls?: ReactNode;
  embedded?: boolean;
}) {
  const id = useId();
  const [width, setWidth] = useState<"desktop" | "phone">("desktop");
  const [full, setFull] = useState(false);
  return (
    <section className={styles.lens} aria-labelledby={id + "-heading"} data-studio-preview={embedded ? "" : undefined}>
      <div className={styles.toolbar}>
        <h4 id={id + "-heading"}>YouTube preview</h4>
        <fieldset className={styles.widths}>
          <legend className="sr-only">Preview width</legend>
          <label><input type="radio" name={id} checked={width === "desktop"} onChange={() => setWidth("desktop")} /> Desktop</label>
          <label><input type="radio" name={id} checked={width === "phone"} onChange={() => setWidth("phone")} /> Phone</label>
        </fieldset>
      </div>
      <div className={styles.stage} data-width={width} data-full={full}>
        {artwork}
        <div className={styles.copy}>
          <p className={styles.title} dir="auto">{title.trim() || <span>Your title</span>}</p>
          <p className={styles.description} dir="auto">{description.trim() || <span>Your description</span>}</p>
          {hashtags.trim() && <p className={styles.tags} dir="auto">{hashtags.trim().split(/\s+/u).join(" ")}</p>}
        </div>
      </div>
      <p className={styles.note}>Approximate layout. Clipping here doesn’t change your export.</p>
      <div className={styles.controls}>
        <label>
          <input type="checkbox" checked={full} onChange={event => setFull(event.currentTarget.checked)} /> Show full text
        </label>
        {controls}
      </div>
    </section>
  );
}
