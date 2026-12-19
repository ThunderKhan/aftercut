"use client";

import { useRef, useState } from "react";
import type { GuideIndexEntry } from "./guidebook";
import styles from "./guide.module.css";

function normalized(value: string) {
  return value.normalize("NFKD").replace(/\p{M}/gu, "").replace(/[’‘]/gu, "'").toLowerCase();
}

export function GuideSearch({ index }: { index: readonly GuideIndexEntry[] }) {
  const [query, setQuery] = useState("");
  const field = useRef<HTMLInputElement>(null);
  const words = normalized(query).trim().split(/\s+/u).filter(Boolean);
  const matches = index.filter(({ text }) => {
    const content = normalized(text);
    return words.every(word => content.includes(word));
  });

  return (
    <nav className={styles.index} aria-labelledby="guide-index-title">
      <h2 id="guide-index-title" className={styles.caption}><span aria-hidden="true">↳ </span> On this page</h2>
      <form role="search" aria-label="Search the Aftercut guide" onSubmit={event => {
        event.preventDefault();
        if (words.length && matches[0]) {
          window.location.hash = matches[0].id;
          const chapter = document.getElementById(matches[0].id);
          chapter?.scrollIntoView({ block: "start" });
          chapter?.focus({ preventScroll: true });
        }
      }}>
        <label htmlFor="aftercut-guide-search" className={styles.searchLabel}>Search guides</label>
        <div className={styles.searchRow}>
          <input id="aftercut-guide-search" ref={field} type="search" value={query} maxLength={100}
            placeholder="Try: exports" aria-describedby="aftercut-guide-count"
            onChange={event => setQuery(event.currentTarget.value)} />
          <button type="submit" disabled={!words.length || !matches.length}>Go</button>
        </div>
        <p id="aftercut-guide-count" className={styles.count} role="status">
          {words.length ? `${matches.length} of ${index.length} guides` : `${index.length} guides`}
        </p>
      </form>
      {matches.length ? (
        <ol className={styles.indexLinks}>
          {matches.map(({ id, title }) => (
            <li key={id}><a href={`#${id}`}>{title}<span aria-hidden="true">↗</span></a></li>
          ))}
        </ol>
      ) : (
        <div className={styles.empty}>
          <p>No guide matches. Try “copy”, “draft” or “privacy”.</p>
          <button type="button" onClick={() => { setQuery(""); field.current?.focus(); }}>Clear search</button>
        </div>
      )}
    </nav>
  );
}
