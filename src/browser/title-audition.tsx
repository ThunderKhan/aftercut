"use client";

import { useId, useState } from "react";

import type { GeneratedKit } from "@/services/editorial-kit";

import styles from "./title-audition.module.css";

type Strategy = GeneratedKit["titles"][number]["strategy"];
type Option = Readonly<{ strategy: Strategy; title: string; rationale: string | null }>;
type Pair = Readonly<{ left: Strategy; right: Strategy }>;

export function TitleAudition({ options, selected, onSelect, embedded = false }: {
  options: readonly Option[];
  selected: Strategy;
  onSelect: (strategy: Strategy) => void;
  embedded?: boolean;
}) {
  const heading = useId();
  const [pair, setPair] = useState<Pair>(() => ({
    left: selected,
    right: options.find(option => option.strategy !== selected)?.strategy ?? selected,
  }));
  const cards = [pair.left, pair.right].flatMap(strategy => {
    const option = options.find(entry => entry.strategy === strategy);
    return option ? [option] : [];
  });
  const slots = ["left", "right"] as const;
  const selection = options.find(option => option.strategy === selected);

  const selectors = (
    <fieldset className={styles.selectors}>
      <legend className="sr-only">Choose the two titles to compare</legend>
      {slots.map((slot, index) => (
        <label key={slot}>
          <span>Compare title {index === 0 ? "A" : "B"}</span>
          <select value={pair[slot]} onChange={event => {
            const option = options.find(entry => entry.strategy === event.currentTarget.value);
            const other = slot === "left" ? "right" : "left";
            if (!option) return;
            setPair(previous => option.strategy === previous[other]
              ? previous : { ...previous, [slot]: option.strategy });
          }}>
            {options.map(option => (
              <option key={option.strategy} value={option.strategy}
                disabled={option.strategy === pair[slot === "left" ? "right" : "left"]}>
                {option.strategy} · {option.title || "Untitled"}
              </option>
            ))}
          </select>
        </label>
      ))}
    </fieldset>
  );
  const shortlist = (
    <ol className={styles.titleList} role="list" aria-label="Choose from all titles">
      {options.map(option => {
        const chosen = selected === option.strategy;
        return (
          <li key={option.strategy}>
            <button type="button" className={styles.titlePick} aria-pressed={chosen}
              onClick={() => { if (!chosen) onSelect(option.strategy); }}>
              <small>{option.strategy}</small>{" "}
              <span dir="auto">{option.title || "Untitled"}</span>
              <span className={styles.titlePickMark} aria-hidden="true">{chosen ? "✓" : null}</span>
            </button>
          </li>
        );
      })}
    </ol>
  );
  const comparison = (
    <div className={styles.cards}>
      {cards.map(option => {
        const chosen = selected === option.strategy;
        const order = options.indexOf(option) + 1;
        const choose = (
          <button type="button" className={styles.choose} aria-disabled={chosen}
            aria-label={(chosen ? "Selected: " : "Use this title: ") + option.strategy}
            onClick={() => { if (!chosen) onSelect(option.strategy); }}>
            {chosen ? <><span aria-hidden="true">✓</span> {embedded ? "Selected title" : "Selected"}</> : <>Use this title <span aria-hidden="true">→</span></>}
          </button>
        );
        return (
          <article key={option.strategy} className={styles.card} data-selected={chosen || undefined}>
            <p className={styles.strategy}>{String(order).padStart(2, "0")} · {option.strategy}</p>
            <p dir="auto" className={styles.optionTitle}>{option.title || "Untitled"}</p>
            {embedded && option.rationale ? <>
              <div className={styles.cardActions}>{choose}</div>
              <details className={styles.cardRationale}>
                <summary aria-label={`Why this title: ${option.strategy}`}>Why this title?</summary>
                <p dir="auto" className={styles.rationale}>{option.rationale}</p>
              </details>
            </> : <>
              {option.rationale && <p dir="auto" className={styles.rationale}>{option.rationale}</p>}
              {choose}
            </>}
          </article>
        );
      })}
    </div>
  );

  return (
    <section className={styles.audition + (embedded ? " " + styles.embedded : "")} aria-labelledby={heading}>
      <div className={styles.auditionHeader}>
        <h3 id={heading}>{embedded ? "Title options" : "Title audition"}</h3>
        {embedded
          ? <p>Choose one of {options.length} titles.</p>
          : <p>Compare two suggestions before choosing the title for your release.</p>}
      </div>
      {embedded ? (
        <div className={styles.embeddedChoices}>
          <details className={styles.embeddedCompare}>
            <summary>Compare two titles</summary>
            {selectors}
            {comparison}
          </details>
          {shortlist}
        </div>
      ) : <>
        <details className={styles.allTitles}>
          <summary>All {options.length} titles</summary>
          {selectors}
          {shortlist}
        </details>
        {comparison}
      </>}
      <p className="sr-only" role="status">{selection ? "Selected title strategy: " + selection.strategy : ""}</p>
    </section>
  );
}
