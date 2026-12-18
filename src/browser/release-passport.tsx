"use client";

import { useId, type ReactNode } from "react";

import type { PublicKit } from "@/services/editorial-kit";

import styles from "./release-passport.module.css";

type Props = {
  kit: PublicKit | null;
  state: "draft" | "changed" | "stale" | "blocked" | "approved";
  actions: ReactNode;
  transient?: boolean;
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
  stale: "Review the latest saved revision before copying or downloading. Keep a separate copy of unsaved edits if the underlying kit changed.",
  blocked: "The saved approval no longer passes the current local checks. Correct the marked fields and approve again.",
  approved: "Each copy or download checks this approved revision again.",
} as const;

export function ReleasePassport({ kit, state, actions, transient = false }: Props) {
  const name = useId();
  return (
    <section className={styles.passport} aria-labelledby={name}>
      <header className={styles.heading}>
        <h4 id={name}>Release Passport</h4>
        <p role="status">{transient && state === "approved" ? "Approved in this tab" : status[state]}</p>
      </header>
      <p className={styles.note}>{transient && state === "approved" ? "Copy and downloads use these same four fields from this tab’s approved revision." : guidance[state]}</p>
      {actions}
      {kit && (
        <>
          <PublicFields kit={kit} />
          <p className={styles.note}>
            Only these four fields leave Studio. Check any private text, credits or links you pasted into them.
          </p>
        </>
      )}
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

export function PublicFields({ kit }: { kit: PublicKit }) {
  return (
    <dl className={styles.fields}>
      <div><dt>Selected title</dt><dd dir="auto" className={styles.title}>{kit.title}</dd></div>
      <div><dt>Description</dt><dd dir="auto" className={styles.description}>{kit.description}</dd></div>
      <div className={styles.tokens}>
        <div><dt>Hashtags</dt><dd><TextTokens items={kit.hashtags} /></dd></div>
        <div><dt>YouTube tags</dt><dd><TextTokens items={kit.tags} /></dd></div>
      </div>
    </dl>
  );
}
