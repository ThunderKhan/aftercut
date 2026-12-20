"use client";

import { useEffect, useRef, useState } from "react";

import styles from "./studio-micro-feedback.module.css";

type CopiedField = "title" | "description";

export function useStudioCopyToast() {
  const [field, setField] = useState<CopiedField | null>(null);
  const timer = useRef<number | undefined>(undefined);
  useEffect(() => () => window.clearTimeout(timer.current), []);

  function clear() {
    window.clearTimeout(timer.current);
    timer.current = undefined;
    setField(null);
  }

  function show(copied: CopiedField) {
    window.clearTimeout(timer.current);
    setField(copied);
    timer.current = window.setTimeout(() => {
      timer.current = undefined;
      setField(null);
    }, 3000);
  }

  return { field, show, clear };
}

export function StudioCopyToast({ field }: { field: CopiedField | null }) {
  return (
    <div className={styles.toastRegion} role="status" aria-live="polite" aria-atomic="true">
      {field && <div className={styles.toast} data-studio-copy-toast={field}>
        <svg aria-hidden="true" viewBox="0 0 20 20" width="17" height="17" fill="none" stroke="currentColor"
          strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round"><path d="m4.5 10 3.6 3.7 7.4-7.4" /></svg>
        <span>Copied {field}.</span>
      </div>}
    </div>
  );
}

export const studioReferenceFeedbackTarget = styles.referenceTarget;

export function useAcceptedReferenceRing() {
  const [revision, setRevision] = useState(0);
  const sequence = useRef(0);
  const timer = useRef<number | undefined>(undefined);
  useEffect(() => () => window.clearTimeout(timer.current), []);

  function play() {
    window.clearTimeout(timer.current);
    setRevision(++sequence.current);
    timer.current = window.setTimeout(() => {
      timer.current = undefined;
      setRevision(0);
    }, 650);
  }

  return { revision, play };
}

export function AcceptedReferenceRing({ revision }: { revision: number }) {
  return revision > 0
    ? <span key={revision} className={styles.ring} aria-hidden="true" data-studio-reference-accepted={revision} />
    : null;
}

export function StudioHalftone() {
  return <div className={styles.halftone} aria-hidden="true" data-studio-halftone="">
    <div className={styles.light} data-studio-light="" />
    <div className={styles.screen} />
  </div>;
}
