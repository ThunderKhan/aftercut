"use client";

import { useState } from "react";

import styles from "./studio-workspace.module.css";

export function StudioRailToggle({ controls }: { controls: string }) {
  const [expanded, setExpanded] = useState(true);
  const label = expanded ? "Collapse sidebar" : "Expand sidebar";

  return (
    <button className={styles.railToggle} type="button" aria-expanded={expanded} aria-controls={controls}
      aria-label={label} title={label} onClick={() => setExpanded(value => !value)}>
      <svg aria-hidden="true" width="19" height="19" viewBox="0 0 20 20" fill="none"
        stroke="currentColor" strokeWidth="1.35" strokeLinecap="round" strokeLinejoin="round">
        <rect x="2.5" y="3.5" width="15" height="13" rx="2" />
        <path d="M7.25 3.75v12.5" />
        <path d={expanded ? "m13 7.8-2.3 2.2 2.3 2.2" : "m11 7.8 2.3 2.2-2.3 2.2"} />
      </svg>
    </button>
  );
}
