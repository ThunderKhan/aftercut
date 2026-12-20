"use client";

import { useId } from "react";

import styles from "./experiment-titles.module.css";

type TitleOption = Readonly<{ id: string; strategy: string; title: string; why: string }>;
type CopyField = "description" | "hashtags" | "tags";
type TitlesProps = {
  options: readonly TitleOption[];
  selectedId: string;
  onSelect: (id: string) => void;
  onTitle: (next: string) => void;
  description: string;
  hashtags: string;
  tags: string;
  onCopyField: (field: CopyField, value: string) => void;
  onReview: () => void;
  canReview: boolean;
};

export function ExperimentTitles({
  options, selectedId, onSelect, onTitle, description, hashtags, tags, onCopyField, onReview, canReview,
}: TitlesProps) {
  const id = useId();
  const selected = options.find(option => option.id === selectedId);

  return (
    <div className={styles.desk}>
      <fieldset className={styles.choices}>
        <legend>Choose a title</legend>
        <ul className={styles.shortlist} role="list">
          {options.map(option => {
            const chosen = option.id === selectedId;
            const row = id + "-" + option.id;
            return (
              <li key={option.id} className={styles.option} data-chosen={chosen || undefined}>
                <input type="radio" className={styles.radio} id={row} name={id + "-titles"}
                  checked={chosen} onChange={() => onSelect(option.id)}
                  aria-labelledby={row + "-strategy"}
                  aria-describedby={chosen ? undefined : row + "-option"} />
                <label htmlFor={row} className={styles.choice}>
                  <span className={styles.strategy} id={row + "-strategy"}>{option.strategy}</span>
                  {chosen
                    ? <span className={styles.selected} aria-hidden="true">Selected title</span>
                    : <span className={styles.titleText} id={row + "-option"} dir="auto">{option.title || "Untitled"}</span>}
                </label>
                {chosen && <input className={styles.titleInput} type="text" aria-label="Selected title"
                  dir="auto" value={option.title} onChange={event => onTitle(event.currentTarget.value)}
                  placeholder="Write a title" />}
              </li>
            );
          })}
        </ul>
        {selected?.why && <details className={styles.reason} key={selected.id}>
          <summary>Why this title?</summary>
          <p dir="auto">{selected.why}</p>
        </details>}
      </fieldset>

      <div className={styles.document}>
        <label className={styles.description}>
          <span>Description</span>
          <textarea rows={3} dir="auto" value={description}
            onChange={event => onCopyField("description", event.currentTarget.value)} />
        </label>
        <div className={styles.metadata}>
          <label>
            <span>Hashtags</span>
            <textarea rows={1} dir="auto" value={hashtags}
              onChange={event => onCopyField("hashtags", event.currentTarget.value)} />
          </label>
          <label>
            <span id={id + "-tags"}>YouTube tags</span>
            <textarea rows={1} dir="auto" value={tags}
              aria-labelledby={id + "-tags"} aria-describedby={id + "-tag-hint"}
              onChange={event => onCopyField("tags", event.currentTarget.value)} />
            <small id={id + "-tag-hint"}>One per line</small>
          </label>
        </div>
      </div>

      <div className={styles.actions}>
        <button type="button" disabled={!canReview} onClick={onReview}>Review &amp; export</button>
      </div>
    </div>
  );
}
