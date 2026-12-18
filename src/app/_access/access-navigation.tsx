"use client";

import Link from "next/link";
import { useLayoutEffect, useRef, type ReactNode } from "react";

import styles from "./access.module.css";

type AccessPath = "/login" | "/signup";

let pendingEntry: { href: AccessPath; expiresAt: number } | undefined;

function clearPendingEntry() {
  pendingEntry = undefined;
  window.removeEventListener("popstate", clearPendingEntry);
}

export function AccessSwitchLink({ href, children }: { href: AccessPath; children: ReactNode }) {
  return (
    <Link className={styles.switchLink} href={href} prefetch={false} onNavigate={() => {
      // Only same-tab App Router navigation gets an entrance; no URL or history state changes.
      pendingEntry = { href, expiresAt: performance.now() + 5_000 };
      window.addEventListener("popstate", clearPendingEntry, { once: true });
    }}>
      {children}
    </Link>
  );
}

export function AccessEntry({ href, children }: { href: AccessPath; children: ReactNode }) {
  const content = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    const panel = content.current;
    if (!panel || !pendingEntry) return;
    const motion = window.matchMedia("(prefers-reduced-motion: no-preference)");
    const stop = () => { delete panel.dataset.authEntryMotion; };
    // Start before the next paint; cleanup can cancel a rehearsal mount in development.
    const frame = requestAnimationFrame(() => {
      const entry = pendingEntry;
      clearPendingEntry();
      if (entry?.href !== href || entry.expiresAt < performance.now() ||
          !motion.matches || panel.contains(document.activeElement)) return;
      panel.dataset.authEntryMotion = href === "/signup" ? "up" : "down";
    });
    motion.addEventListener("change", stop);
    return () => {
      cancelAnimationFrame(frame);
      motion.removeEventListener("change", stop);
      stop();
    };
  }, [href]);

  return (
    <main className={styles.entry} id="main" aria-labelledby="access-title">
      <div className={styles.entryContent} ref={content}
        onAnimationEnd={event => {
          if (event.target === event.currentTarget) delete event.currentTarget.dataset.authEntryMotion;
        }}
        onFocusCapture={event => { delete event.currentTarget.dataset.authEntryMotion; }}>
        {children}
      </div>
    </main>
  );
}
