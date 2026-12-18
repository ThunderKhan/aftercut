"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

import { listGuestProjects } from "@/browser/guest-project-store";
import { guestFormatLabel } from "@/services/guest-project";

import styles from "@/app/studio/studio-workspace.module.css";

type RecentDraft = Readonly<{ id: string; topic: string; format: string | null }>;
type Recent =
  | { status: "loading" | "unavailable" }
  | { status: "ready"; drafts: RecentDraft[] };

export function StudioRecentDrafts() {
  const [recent, setRecent] = useState<Recent>({ status: "loading" });

  useEffect(() => {
    const desktop = window.matchMedia("(min-width: 56rem)");
    let request = 0;
    function refresh() {
      const current = ++request;
      if (!desktop.matches) return;
      // The store scopes and sorts the browser drafts. Keep only display data.
      void listGuestProjects().then(projects => {
        if (request !== current) return;
        const drafts = projects.slice(0, 4).map(({ id, topic, type }) => ({
          id, topic, format: type ? guestFormatLabel(type) : null,
        }));
        setRecent({ status: "ready", drafts });
      }, () => {
        if (request === current) setRecent({ status: "unavailable" });
      });
    }
    refresh();
    desktop.addEventListener("change", refresh);
    window.addEventListener("focus", refresh);
    return () => {
      request += 1;
      desktop.removeEventListener("change", refresh);
      window.removeEventListener("focus", refresh);
    };
  }, []);

  return (
    <div className={styles.navigationGroup}>
      <p className={styles.navigationLabel} id="studio-recent-drafts-label">Recent drafts</p>
      {recent.status === "ready" && recent.drafts.length > 0
        ? <ul role="list" aria-labelledby="studio-recent-drafts-label">
            {recent.drafts.map(({ id, topic, format }) => (
              <li key={id}>
                <Link
                  className={styles.navigationLink}
                  href={"/studio/project/" + id}
                  prefetch={false}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  <svg aria-hidden="true" width="18" height="18" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.45"
                    strokeLinecap="round" strokeLinejoin="round"><path d="M5 3h7l3 3v11H5zM11 3v4h4M8 11h4m-4 3h4" /></svg>
                  <span className={styles.recentCopy}>
                    <span dir="auto">{topic}</span>
                    {format && <span className={styles.recentNote}>{format}</span>}
                    <span className="sr-only"> (opens in a new tab)</span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        : <p className={`${styles.recentNote} ${styles.recentEmpty}`}>
            {recent.status === "loading" ? "Loading browser drafts…" : recent.status === "unavailable" ? "Browser drafts unavailable." : "No saved drafts yet."}
          </p>}
    </div>
  );
}
