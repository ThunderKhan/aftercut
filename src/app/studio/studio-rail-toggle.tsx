"use client";

import Image from "next/image";
import { useEffect, useRef, useState } from "react";

import { StudioRailLucidePaths } from "./studio-rail-icons";

import styles from "./studio-workspace.module.css";

const editing = "input, textarea, select, [contenteditable]:not([contenteditable='false']), [role='textbox'], [role='combobox']";
const suspended = "dialog[open], [aria-modal='true'], .studio-main [aria-busy='true'], .studio-main [aria-label='Generation status']";

function visible(element: Element) {
  return element.getClientRects().length > 0 && getComputedStyle(element).visibility === "visible";
}

export function StudioRailToggle({ controls, initiallyExpanded = true }: { controls: string; initiallyExpanded?: boolean }) {
  const [expanded, setExpanded] = useState(initiallyExpanded);
  const label = expanded ? "Collapse sidebar" : "Expand sidebar";
  const toggle = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    const desktop = window.matchMedia("(min-width: 56rem)");

    function onKeyDown(event: KeyboardEvent) {
      if (event.defaultPrevented || event.repeat || event.isComposing || event.keyCode === 229 ||
        !event.ctrlKey || !event.shiftKey || event.altKey || event.metaKey || event.key.toLowerCase() !== "s") return;

      const button = toggle.current;
      if (!desktop.matches || !document.hasFocus() || !button || !visible(button) ||
        document.activeElement?.closest(editing) ||
        (event.target instanceof Element && event.target.closest(editing)) ||
        [...document.querySelectorAll(suspended)].some(visible)) return;

      event.preventDefault();
      button.click();
    }

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  return (
    <button ref={toggle} className={styles.railToggle} type="button" aria-expanded={expanded} aria-controls={controls}
      aria-label={label} aria-keyshortcuts="Control+Shift+S" onClick={() => setExpanded(value => !value)}>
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
      <span className={styles.railToggleHint} aria-hidden="true">
        <span>{label}</span> <kbd>Ctrl+Shift+S</kbd>
      </span>
    </button>
  );
}
