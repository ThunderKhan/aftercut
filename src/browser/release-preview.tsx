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
  const [view, setView] = useState<"browse" | "watch">("watch");
  const browse = embedded && view === "browse";
  const [full, setFull] = useState(false);
  return (
    <section className={styles.lens} aria-labelledby={id + "-heading"} data-studio-preview={embedded ? "" : undefined}>
      <div className={styles.toolbar}>
        <h4 id={id + "-heading"}>YouTube preview</h4>
        <div className={styles.viewOptions}>
          {embedded && <fieldset className={styles.widths}>
            <legend className="sr-only">Preview layout</legend>
            <label><input type="radio" name={id + "-layout"} checked={!browse} onChange={() => setView("watch")} /> Watch</label>
            <label><input type="radio" name={id + "-layout"} checked={browse} onChange={() => setView("browse")} /> Browse</label>
          </fieldset>}
          <fieldset className={styles.widths}>
            <legend className="sr-only">Preview width</legend>
            <label><input type="radio" name={id} checked={width === "desktop"} onChange={() => setWidth("desktop")} /> Desktop</label>
            <label><input type="radio" name={id} checked={width === "phone"} onChange={() => setWidth("phone")} /> Phone</label>
          </fieldset>
        </div>
      </div>
      <div className={styles.stage} data-width={width} data-full={full} data-layout={browse ? "browse" : "watch"}>
        {embedded ? artwork ? <div className={styles.artwork}>
          {artwork}<span className={styles.artworkLabel}>Local artwork · preview only</span>
        </div> : browse ? <p className={styles.noThumbnail}>No thumbnail shown</p> : null : artwork}
        <div className={styles.copy}>
          {(!embedded || title.trim()) && <p className={styles.title} dir="auto">{title.trim() || <span>Your title</span>}</p>}
          {!browse && (!embedded || description.trim() || hashtags.trim()) && <div className={styles.watchDescription}>
            {(!embedded || description.trim()) && <p className={styles.description} dir="auto">{description.trim() || <span>Your description</span>}</p>}
            {hashtags.trim() && <p className={styles.tags} dir="auto">{hashtags.trim().split(/\s+/u).join(" ")}</p>}
          </div>}
        </div>
      </div>
      <div className={styles.controls}>
        <p className={styles.note}>Approximate layout. Clipping here doesn’t change your export.</p>
        {embedded ? <button type="button" aria-expanded={full} className={styles.expand}
          onClick={() => setFull(current => !current)}>{full ? "Show less" : "Show full text"}</button> :
          <label>
            <input type="checkbox" checked={full} onChange={event => setFull(event.currentTarget.checked)} /> Show full text
          </label>}
        {controls}
      </div>
    </section>
  );
}
