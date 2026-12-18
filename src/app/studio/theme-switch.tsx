"use client";

import { useState } from "react";
import { saveStudioAppearance, useStudioScheme } from "@/browser/studio-appearance";
import styles from "./studio-workspace.module.css";

export function ThemeSwitch() {
  const dark = useStudioScheme() === "dark";
  const [temporary, setTemporary] = useState(false);
  const label = dark ? "Switch to light mode" : "Switch to dark mode";
  return (
    <div className={styles.appearance}>
      <button type="button" aria-label={label} title={label}
        onClick={() => setTemporary(!saveStudioAppearance(dark ? "light" : "dark"))}>
        <svg aria-hidden="true" viewBox="0 0 24 24" width="19" height="19" fill="none"
          stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
          {dark ? <><circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5"/></>
            : <path d="M20.6 13.2A9 9 0 0 1 10.8 3.4 9 9 0 1 0 20.6 13.2Z"/>}
        </svg>
      </button>
      {temporary && <span role="status">Theme changed for this tab only.</span>}
    </div>
  );
}
