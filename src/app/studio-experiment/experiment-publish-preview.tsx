"use client";

import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import styles from "./experiment-publish-preview.module.css";

const devices = ["Desktop", "Phone"] as const;

export function ExperimentPublishPreview({ title, description, hashtags, artwork }: {
  title: string;
  description: string;
  hashtags: string;
  artwork: ReactNode;
}) {
  const id = useId();
  const [device, setDevice] = useState<(typeof devices)[number]>("Desktop");
  const [expanded, setExpanded] = useState(false);
  const [clipped, setClipped] = useState(false);
  const descriptionRef = useRef<HTMLParagraphElement>(null);
  const hasDescription = Boolean(description.trim());

  useEffect(() => {
    const paragraph = descriptionRef.current;
    if (!paragraph || expanded) return;
    function measure() {
      if (paragraph) setClipped(paragraph.scrollHeight - paragraph.clientHeight > 1);
    }
    const frame = requestAnimationFrame(measure);
    const observer = new ResizeObserver(measure);
    observer.observe(paragraph);
    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
    };
  }, [description, device, expanded]);

  return (
    <section className={styles.preview} aria-labelledby={id + "-heading"}>
      <header className={styles.header}>
        <h3 id={id + "-heading"}>YouTube preview</h3>
        <fieldset className={styles.devices}>
          <legend className="sr-only">Preview device</legend>
          {devices.map(option => (
            <label key={option}>
              <input type="radio" name={id} checked={device === option} onChange={() => setDevice(option)} />
              {option}
            </label>
          ))}
        </fieldset>
      </header>
      <div className={styles.viewer} data-preview-device={device.toLowerCase()}>
        {artwork ? <div className={styles.frame}>{artwork}</div> :
          <p className={styles.noArtwork}>No thumbnail selected</p>}
        <h4 className={styles.title} dir="auto">{title.trim() || "Your release title"}</h4>
        <p id={id + "-description"} ref={descriptionRef} className={styles.description}
          data-preview-expanded={expanded} dir="auto">{description.trim() || "Your description appears here."}</p>
        {hasDescription && (clipped || expanded) && (
          <button type="button" className={styles.more} aria-expanded={expanded}
            aria-controls={id + "-description"} onClick={() => setExpanded(value => !value)}>
            {expanded ? "Show less" : "Show more"}
          </button>
        )}
        {hashtags.trim() && <p className={styles.hashtags} dir="auto">{hashtags.trim().split(/\s+/u).join(" ")}</p>}
      </div>
      <p className={styles.note}>Approximate layout. Your export keeps the full text.</p>
    </section>
  );
}
