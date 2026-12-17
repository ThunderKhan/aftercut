"use client";

import { useRef, useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";

import { createGuestProject, guestStorageMessage } from "@/browser/guest-project-store";
import { guestProjectDraft, guestProjectFormats } from "@/services/guest-project";

export function GuestProjectCreate() {
  const router = useRouter();
  const [topic, setTopic] = useState("");
  const [format, setFormat] = useState("");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<{ message: string; input: boolean } | null>(null);
  const topicInput = useRef<HTMLInputElement>(null);
  const busy = useRef(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy.current) return;
    const draft = guestProjectDraft.safeParse({ topic, ...(format ? { type: format } : {}) });
    if (!draft.success) {
      setError({ input: true, message: draft.error.issues[0]?.message ?? "Check your project details." });
      topicInput.current?.focus();
      return;
    }
    busy.current = true;
    setPending(true);
    setError(null);
    try {
      const project = await createGuestProject(draft.data);
      router.push("/studio/project/" + project.id);
    } catch (cause) {
      setError({ input: false, message: guestStorageMessage(cause) });
      busy.current = false;
      setPending(false);
    }
  }

  return (
    <form onSubmit={submit} aria-busy={pending} noValidate>
      <div className="studio-field">
        <label htmlFor="release-topic">Release topic</label>
        <input
          id="release-topic"
          ref={topicInput}
          type="text"
          name="topic"
          required
          value={topic}
          onChange={(event) => { setTopic(event.target.value); if (error?.input) setError(null); }}
          readOnly={pending}
          aria-invalid={error?.input || undefined}
          aria-describedby={error?.input ? "studio-topic-help guest-create-error" : "studio-topic-help"}
          placeholder="e.g. Night Ferry, a short film"
        />
        <p id="studio-topic-help">A title or a short description is enough. Up to 160 characters.</p>
      </div>
      <div className="studio-field">
        <label htmlFor="guest-format">Format <span className="guest-optional">(optional)</span></label>
        <select id="guest-format" name="format" value={format} disabled={pending} onChange={(event) => setFormat(event.target.value)}>
          <option value="">No format selected</option>
          {guestProjectFormats.map(([id, label]) => <option key={id} value={id}>{label}</option>)}
        </select>
      </div>
      {error && <p id="guest-create-error" className="guest-error" role="alert">{error.message}</p>}
      <div className="guest-actions">
        <button className="studio-primary" type="submit" disabled={pending}>{pending ? "Saving…" : "Create local draft"}</button>
        <Link className="guest-quiet" href="/studio">All projects</Link>
      </div>
    </form>
  );
}
