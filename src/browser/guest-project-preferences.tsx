"use client";

import { useId, useRef, useState, type FormEvent } from "react";
import { guestLanguage, guestLanguageName } from "@/services/guest-language";
import { guestProjectFormats, type GuestProject } from "@/services/guest-project";
import styles from "./guest-project-workflow.module.css";

export type GuestProjectPreferenceValues = Pick<GuestProject, "language" | "type">;
type SaveResult = { ok: true } | { ok: false; message: string };

export function GuestProjectPreferences({ preferences, disabled, onDirtyChange, onSave }: {
  preferences: GuestProjectPreferenceValues;
  disabled: boolean;
  onDirtyChange: (dirty: boolean) => void;
  onSave: (values: GuestProjectPreferenceValues) => Promise<SaveResult>;
}) {
  const id = useId();
  const [pending, setPending] = useState<GuestProjectPreferenceValues | null>(null);
  const [notice, setNotice] = useState("");
  const [problem, setProblem] = useState("");
  const languageControl = useRef<HTMLSelectElement>(null);
  const saving = useRef(false);
  const values = pending ?? preferences;
  const dirty = values.language !== preferences.language || values.type !== preferences.type;

  function update(next: GuestProjectPreferenceValues) {
    setPending(next);
    setNotice("");
    setProblem("");
    onDirtyChange(next.language !== preferences.language || next.type !== preferences.type);
  }

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!dirty || disabled || saving.current) return;
    saving.current = true;
    setProblem("");
    try {
      const result = await onSave({ language: values.language, type: values.type });
      if (!result.ok) {
        setProblem(result.message);
        return;
      }
      setPending(null);
      onDirtyChange(false);
      setNotice("Preferences saved to this browser.");
    } catch {
      setProblem("Could not save these preferences. Your previous choices are unchanged.");
    } finally {
      saving.current = false;
      requestAnimationFrame(() => { if (document.activeElement === document.body) languageControl.current?.focus(); });
    }
  }

  return (
    <form onSubmit={save} aria-describedby={id + "-help"}>
      <fieldset className={styles.editorFields} disabled={disabled}>
        <legend className="sr-only">Release preferences</legend>
        <p id={id + "-help"}>Saving changes keeps your existing words and requires a fresh review before export. Nothing is translated or sent.</p>
        <div className={styles.field}>
          <label htmlFor={id + "-language"}>Output language</label>
          <select id={id + "-language"} ref={languageControl} value={values.language} onChange={event => {
            const language = guestLanguage.safeParse(event.currentTarget.value);
            if (language.success) update({ ...values, language: language.data });
          }}>
            {guestLanguage.options.map(option => <option key={option} value={option}>{guestLanguageName[option]}</option>)}
          </select>
        </div>
        <div className={styles.field}>
          <label htmlFor={id + "-format"}>Release format</label>
          <select id={id + "-format"} value={values.type ?? ""} onChange={event => {
            const value = event.currentTarget.value;
            const format = guestProjectFormats.find(([option]) => option === value);
            if (!value || format) update({ ...values, type: format?.[0] });
          }}>
            <option value="">Not set</option>
            {guestProjectFormats.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
          </select>
        </div>
        {dirty && <p>Save or cancel your preference changes to continue.</p>}
        <div className={styles.actions}>
          <button className="guest-quiet" type="submit" disabled={!dirty}>Save preferences</button>
          <button className="guest-quiet" type="button" disabled={!dirty} onClick={() => {
            update(preferences);
            languageControl.current?.focus();
          }}>Cancel changes</button>
        </div>
      </fieldset>
      <p className={notice ? "guest-message" : "sr-only"} role="status">{notice}</p>
      <p className={problem ? "guest-error" : "sr-only"} role="alert">{problem}</p>
    </form>
  );
}
