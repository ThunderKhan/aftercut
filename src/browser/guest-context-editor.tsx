"use client";

import { useRef, useState, type FormEvent } from "react";

import {
  asReleaseContextDraft, contextScalarFields, releaseContextDraft,
  type ReleaseContextDraft, type SavedReleaseContext,
} from "@/services/release-context";

type Field = keyof ReleaseContextDraft;
type SaveContext = (draft: ReleaseContextDraft) => Promise<
  { ok: true; value?: SavedReleaseContext } | { ok: false; message: string }
>;

const extraFields = [
  ["pastedText", "Paste lyrics or a script", 5, "Private text. Formatting and line breaks are retained."],
  ["creditsText", "Credits", 3, "One credit per line. Leave blank if a credit is unknown."],
  ["linksText", "Reference links", 3, "One HTTP or HTTPS link per line. Aftercut does not open or analyze links."],
] as const;

export function GuestContextEditor({
  initial, save,
}: { initial?: SavedReleaseContext | undefined; save: SaveContext }) {
  const [draft, setDraft] = useState(() => asReleaseContextDraft(initial));
  const [pending, setPending] = useState(false);
  const [problems, setProblems] = useState<Partial<Record<Field, string>>>({});
  const [notice, setNotice] = useState<{ kind: "saved" | "error"; text: string } | null>(null);
  const busy = useRef(false);

  function change<K extends Field>(key: K, value: ReleaseContextDraft[K]) {
    setDraft((current) => ({ ...current, [key]: value }));
    setProblems((current) => { const next = { ...current }; delete next[key]; return next; });
    setNotice(null);
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy.current) return;
    const parsed = releaseContextDraft.safeParse(draft);
    if (!parsed.success) {
      const fields = parsed.error.flatten().fieldErrors;
      const next: Partial<Record<Field, string>> = {};
      for (const key of Object.keys(fields) as Field[]) {
        const message = fields[key]?.[0];
        if (message) next[key] = message;
      }
      setProblems(next);
      setNotice({ kind: "error", text: "Check the highlighted context fields." });
      const name = parsed.error.issues[0]?.path[0];
      const field = typeof name === "string" ? event.currentTarget.elements.namedItem(name) : undefined;
      if (field instanceof HTMLElement) field.focus();
      return;
    }
    busy.current = true;
    setPending(true);
    setProblems({});
    setNotice(null);
    try {
      const result = await save(draft);
      if (result.ok) {
        setDraft(asReleaseContextDraft(result.value));
        setNotice({ kind: "saved", text: "Optional context saved to this browser." });
      } else {
        setNotice({ kind: "error", text: result.message });
      }
    } catch {
      setNotice({ kind: "error", text: "The optional context was not saved. Your previous draft is unchanged." });
    } finally {
      busy.current = false;
      setPending(false);
    }
  }

  return (
    <details className="guest-context studio-brief">
      <summary>
        <span className="studio-marker">Optional / Inputs</span>
        <strong>Release context</strong>
      </summary>
      <form onSubmit={submit} noValidate aria-busy={pending}>
        <p className="guest-context-note">A topic is enough. Add details only when they clarify the release. These notes stay in this browser; no link or text is sent anywhere by this form.</p>
        <div className="guest-context-grid">
          {contextScalarFields.map(([key, label, limit]) => (
            <div key={key} className={"studio-field guest-context-field" + (key === "brief" ? " guest-context-full" : "")}>
              <label htmlFor={"guest-context-" + key}>{label}</label>
              {key === "brief" ? (
                <textarea id={"guest-context-" + key} name={key} rows={3} value={draft[key]} readOnly={pending}
                  aria-invalid={problems[key] ? true : undefined}
                  aria-describedby={"guest-context-help-" + key}
                  onChange={(event) => change(key, event.target.value)} />
              ) : (
                <input id={"guest-context-" + key} name={key} value={draft[key]} readOnly={pending}
                  aria-invalid={problems[key] ? true : undefined}
                  aria-describedby={"guest-context-help-" + key}
                  onChange={(event) => change(key, event.target.value)} />
              )}
              <p id={"guest-context-help-" + key} className={problems[key] ? "guest-context-error" : undefined}>
                {problems[key] ?? "Up to " + limit + " characters."}
              </p>
            </div>
          ))}
        </div>
        <div className="studio-field guest-context-field">
          <label htmlFor="guest-context-paste-kind">Pasted source type</label>
          <select id="guest-context-paste-kind" name="pasteKind" value={draft.pasteKind} disabled={pending}
            onChange={(event) => change("pasteKind", event.target.value === "lyrics" ? "lyrics" : "script")}>
            <option value="script">Script</option>
            <option value="lyrics">Lyrics</option>
          </select>
        </div>
        {extraFields.map(([key, label, rows, note]) => (
          <div key={key} className="studio-field guest-context-field">
            <label htmlFor={"guest-context-" + key}>{label}</label>
            <textarea id={"guest-context-" + key} name={key} rows={rows} value={draft[key]} readOnly={pending}
              aria-invalid={problems[key] ? true : undefined}
              aria-describedby={"guest-context-help-" + key}
              onChange={(event) => change(key, event.target.value)} />
            <p id={"guest-context-help-" + key} className={problems[key] ? "guest-context-error" : undefined}>
              {problems[key] ?? note}
            </p>
          </div>
        ))}
        {notice && <p className={notice.kind === "error" ? "guest-error" : "guest-message"}
          role={notice.kind === "error" ? "alert" : "status"}>{notice.text}</p>}
        <div className="guest-actions">
          <button type="submit" className="studio-primary" disabled={pending}>{pending ? "Saving…" : "Save optional context"}</button>
        </div>
      </form>
    </details>
  );
}
