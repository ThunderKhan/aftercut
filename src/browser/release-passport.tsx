"use client";

import { useId, useState, type ReactNode } from "react";

import type { PublicKit } from "@/services/editorial-kit";

import styles from "./release-passport.module.css";

type Props = {
  kit: PublicKit | null;
  state: "draft" | "changed" | "stale" | "blocked" | "approved";
  actions: ReactNode;
};

const status = {
  draft: "Approval needed",
  changed: "Approval cleared",
  stale: "Saved approval changed",
  blocked: "Approval needs review",
  approved: "Approved on this browser",
} as const;

const guidance = {
  draft: "Approve a revision to see exactly what copy and download will use.",
  changed: "Your edits are not approved. Review them and approve again to restore export.",
  stale: "Reopen the project and review the saved revision before copying or downloading.",
  blocked: "The saved approval no longer passes the current local checks. Correct the marked fields and approve again.",
  approved: "Copy and downloads use these same four approved fields. Each action checks the saved revision again.",
} as const;

export function ReleasePassport({ kit, state, actions }: Props) {
  const name = useId();
  return (
    <section className={styles.passport} aria-labelledby={name}>
      <header className={styles.heading}>
        <h4 id={name}>Release Passport</h4>
        <p role="status">{status[state]}</p>
      </header>
      <p className={styles.note}>{guidance[state]}</p>
      {kit && (
        <>
          <dl className={styles.fields}>
            <div><dt>Selected title</dt><dd className={styles.title}>{kit.title}</dd></div>
            <div><dt>Description</dt><dd className={styles.description}>{kit.description}</dd></div>
            <div className={styles.tokens}>
              <div><dt>Hashtags</dt><dd><TextTokens items={kit.hashtags} /></dd></div>
              <div><dt>YouTube tags</dt><dd><TextTokens items={kit.tags} /></dd></div>
            </div>
          </dl>
          <ReleaseLens kit={kit} />
          <p className={styles.note}>
            This local export has no separate credits, links, or language fields. Private context is not added automatically. Check any text you pasted into the public fields.
          </p>
        </>
      )}
      {actions}
    </section>
  );
}

function TextTokens({ items }: { items: readonly string[] }) {
  return items.length ? (
    <ul role="list" className={styles.list}>
      {items.map((text, index) => <li key={index}>{text}</li>)}
    </ul>
  ) : <span className={styles.note}>None included</span>;
}

function ReleaseLens({ kit }: { kit: PublicKit }) {
  const name = useId();
  const [width, setWidth] = useState<"desktop" | "phone">("desktop");
  return (
    <details className={styles.lens}>
      <summary>Approximate YouTube preview</summary>
      <p className={styles.note}>Only the approved title and description appear here. Line breaks and clipping may differ on YouTube. No artwork is used in this preview.</p>
      <fieldset className={styles.widths}>
        <legend>Preview width</legend>
        <label><input type="radio" name={name} checked={width === "desktop"} onChange={() => setWidth("desktop")} /> Desktop</label>
        <label><input type="radio" name={name} checked={width === "phone"} onChange={() => setWidth("phone")} /> Phone</label>
      </fieldset>
      <div className={styles.preview} data-width={width}>
        <p className={styles.previewTitle}>{kit.title}</p>
        <p className={styles.previewDescription}>{kit.description}</p>
      </div>
    </details>
  );
}
