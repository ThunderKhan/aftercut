"use client";

import Image from "next/image";
import { useState } from "react";

import { StudioRailLucidePaths } from "./studio-rail-icons";

import styles from "./studio-workspace.module.css";

export function StudioRailToggle({ controls, initiallyExpanded = true }: { controls: string; initiallyExpanded?: boolean }) {
  const [expanded, setExpanded] = useState(initiallyExpanded);
  const label = expanded ? "Collapse sidebar" : "Expand sidebar";

  return (
    <button className={styles.railToggle} type="button" aria-expanded={expanded} aria-controls={controls}
      aria-label={label} onClick={() => setExpanded(value => !value)}>
      {!expanded && (
        <Image className={styles.railToggleMark} src="/landing-tempo/aftercut-icon.svg" alt=""
          width={25} height={25} unoptimized />
      )}
      <svg className={styles.railToggleIcon} aria-hidden="true" width="19" height="19"
        viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round"
        strokeLinejoin="round">
        {expanded ? (
          <>
            <rect x="2.5" y="3.5" width="15" height="13" rx="2" />
            <path d="M7.25 3.75v12.5" />
            <path d="m13 7.8-2.3 2.2 2.3 2.2" />
          </>
        ) : <StudioRailLucidePaths icon="panel-left-open" />}
      </svg>
      <span className={styles.railToggleHint} aria-hidden="true">{label}</span>
    </button>
  );
}
