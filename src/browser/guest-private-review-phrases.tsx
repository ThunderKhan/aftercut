"use client";

import { useId, useRef, useState, type FormEvent } from "react";
import { inspectLocalReviewPhrases, localReviewPhraseLimits, parseLocalReviewPhrases } from "@/services/local-review-phrases";
import styles from "./guest-project-workflow.module.css";

const errors = {
  "input-size": "This list is too large. Remove or shorten some phrases and try again.",
  "too-many": "Keep 20 phrases or fewer.",
  "phrase-size": "Keep each phrase to 160 characters or fewer.",
  "total-size": "Keep the complete list to 1,600 characters or fewer.",
  "invalid-characters": "Remove unsupported characters and keep one phrase per line.",
};

export function GuestPrivateReviewPhrases({ phrases, disabled, onDirtyChange, onSave }: {
  phrases?: readonly string[];
  disabled?: boolean;
  onDirtyChange: (dirty: boolean) => void;
  onSave: (phrases: readonly string[]) => Promise<{ ok: true; phrases: readonly string[] } | { ok: false; message: string }>;
}) {
  const id = useId();
  const saved = phrases?.join("\n") ?? "";
  const [pending, setPending] = useState<string | null>(null);
  const [problem, setProblem] = useState("");
  const [notice, setNotice] = useState("");
  const [saving, setSaving] = useState(false);
  const editor = useRef<HTMLTextAreaElement>(null);
  const form = useRef<HTMLFormElement>(null);
  const inFlight = useRef(false);
  const text = pending ?? saved;
  const dirty = text !== saved;
  const legacyPartial = inspectLocalReviewPhrases({ title: "", description: "", hashtags: [], tags: [] }, phrases).coverage === "partial";

  function change(value: string) {
    setPending(value);
    setProblem("");
    setNotice("");
    onDirtyChange(value !== saved);
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!dirty || disabled || inFlight.current) return;
    const parsed = parseLocalReviewPhrases(text);
    if (!parsed.ok) {
      setProblem(errors[parsed.code]);
      editor.current?.focus();
      return;
    }
    inFlight.current = true;
    setSaving(true);
    setProblem("");
    setNotice("");
    try {
      const result = await onSave(parsed.phrases);
      if (result.ok) {
        setPending(result.phrases.join("\n"));
        onDirtyChange(false);
        setNotice(result.phrases.length ? "Private phrases saved to this browser." : "No private phrases are saved.");
      } else {
        setProblem(result.message);
      }
    } catch {
      setProblem("Could not save these phrases. Your previous choices are unchanged.");
    } finally {
      inFlight.current = false;
      setSaving(false);
      requestAnimationFrame(() => {
        if (document.activeElement === document.body || form.current?.contains(document.activeElement))
          editor.current?.focus();
      });
    }
  }

  return (
    <details className="guest-context studio-brief">
      <summary><strong>Private review phrases</strong></summary>
      <form ref={form} onSubmit={submit} noValidate aria-busy={saving}>
        <fieldset disabled={disabled || saving}>
          <legend className="sr-only">Edit private review phrases</legend>
          <div className={styles.field}>
            <label htmlFor={id + "-phrases"}>Private phrases, one per line</label>
            <textarea id={id + "-phrases"} ref={editor} rows={4} value={text}
              aria-describedby={[id + "-scope", legacyPartial ? id + "-legacy" : "", problem ? id + "-error" : ""].filter(Boolean).join(" ")}
              aria-invalid={problem ? true : undefined} onChange={event => change(event.currentTarget.value)} />
            <p id={id + "-scope"}>Optional. Checks for the same wording and capitalization in your public copy. It won’t detect paraphrases or every spoiler, block approval, or send these phrases anywhere. Saving changes requires a fresh review before export.</p>
            {legacyPartial && <p id={id + "-legacy"}>Some saved phrases are outside the check’s limits. Edit them to bring this list within {localReviewPhraseLimits.count} phrases, {localReviewPhraseLimits.phraseCodePoints} characters each and {localReviewPhraseLimits.totalCodePoints} total. Nothing is removed unless you save.</p>}
          </div>
          {dirty && <p>Save or cancel your private phrase changes to continue.</p>}
          <div className={styles.actions}>
            <button type="submit" className="guest-quiet" disabled={!dirty}>Save private phrases</button>
            <button type="button" className="guest-quiet" disabled={!dirty} onClick={() => {
              change(saved);
              editor.current?.focus();
            }}>Cancel phrase changes</button>
          </div>
        </fieldset>
        <p className={notice ? "guest-message" : "sr-only"} role="status">{notice}</p>
        <p id={id + "-error"} className={problem ? "guest-error" : "sr-only"} role="alert">{problem}</p>
      </form>
    </details>
  );
}
