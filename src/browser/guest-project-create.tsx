"use client";

import { useRef, useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";

import { createGuestProject, guestStorageMessage } from "@/browser/guest-project-store";
import { releaseLanguage } from "@/browser/guest-release-language";
import { sampleLanguage, sampleLanguageName } from "@/services/generation/sample-language";
import { guestProjectDraft, guestProjectFormats, guestTopicLimit, type GuestProject } from "@/services/guest-project";

const formatOptions = [...guestProjectFormats, ["", "Still deciding"] as const];

export function GuestProjectCreate() {
  const router = useRouter();
  const [topic, setTopic] = useState("");
  const [format, setFormat] = useState<NonNullable<GuestProject["type"]> | "">("");
  const [language, setLanguage] = useState<keyof typeof sampleLanguageName>("en");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<{ message: string; input: boolean } | null>(null);
  const topicInput = useRef<HTMLInputElement>(null);
  const busy = useRef(false);
  const formatCopy = releaseLanguage(format || undefined);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy.current) return;
    const draft = guestProjectDraft.safeParse({ topic, language, ...(format ? { type: format } : {}) });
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
    <div className="guest-setup">
      <section className="guest-setup-form" aria-labelledby="studio-brief-title">
        <h2 id="studio-brief-title">Name the project.</h2>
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
              placeholder={format ? "e.g. " + formatCopy.example : "A working title or a short description"}
              autoComplete="off"
            />
            <div className="guest-field-meta">
              <p id="studio-topic-help">A working title is enough. Up to {guestTopicLimit} characters.</p>
              <span aria-hidden="true" data-over={topic.trim().length > guestTopicLimit || undefined}>{topic.trim().length} / {guestTopicLimit}</span>
            </div>
          </div>

          <fieldset className="guest-format" disabled={pending}>
            <legend>Release format <span className="guest-optional">(optional)</span></legend>
            <div className="guest-format-options">
              {formatOptions.map(([id, label]) => (
                <label className="guest-format-option" key={id}>
                  <input type="radio" name="format" value={id} checked={format === id} onChange={() => setFormat(id)} />
                  {label}
                </label>
              ))}
            </div>
          </fieldset>
          <fieldset className="guest-format" disabled={pending} aria-describedby="guest-language-help">
            <legend>Sample language</legend>
            <div className="guest-format-options">
              {sampleLanguage.options.map((code) => (
                <label className="guest-format-option" key={code}>
                  <input type="radio" name="language" value={code} checked={language === code} onChange={() => setLanguage(code)} />
                  {sampleLanguageName[code]}{code === "hi" && <span lang="hi">हिन्दी</span>}
                </label>
              ))}
            </div>
            <p id="guest-language-help" className="guest-setup-note">This sets the template language for this draft. Your topic isn’t translated.</p>
          </fieldset>
          {error && <p id="guest-create-error" className="guest-error" role="alert">{error.message}</p>}
          <div className="guest-actions">
            <button className="studio-primary" type="submit" disabled={pending}>{pending ? "Saving draft…" : "Create local draft"}</button>
            <Link className="guest-text-link" href="/studio">All projects</Link>
          </div>
          <p className="guest-setup-note">This is a guest draft. It stays in this browser, and its template doesn’t use a provider.</p>
        </form>
      </section>

      <section className="guest-setup-sheet" aria-labelledby="studio-preview-title">
        <div className="guest-sheet-top">
          <p>Workspace preview</p>
          <span>Sample</span>
        </div>
        <h2 id="studio-preview-title">The release desk.</h2>
        <p className="guest-sheet-context">{formatCopy.desk}</p>
        <ol className="guest-sheet-deliverables">
          <li><span aria-hidden="true">01</span><div><strong>Five title angles</strong><p>{formatCopy.angle}</p></div></li>
          <li><span aria-hidden="true">02</span><div><strong>Editable release copy</strong><p>One description, with hashtags and video tags kept separate.</p></div></li>
          <li><span aria-hidden="true">03</span><div><strong>Copy or download</strong><p>Review and approve before taking the words out of the studio.</p></div></li>
        </ol>
      </section>
    </div>
  );
}
