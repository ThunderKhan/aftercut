"use client";

import { useRef, useState, type FormEvent } from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";

import { createGuestProject, guestStorageMessage } from "@/browser/guest-project-store";
import { sampleLanguage, sampleLanguageName } from "@/services/generation/sample-language";
import { guestProjectDraft, guestProjectFormats, guestTopicLimit, type GuestProject } from "@/services/guest-project";

import styles from "@/app/studio/studio-workspace.module.css";

const topicHints = {
  song: "Song title or short premise",
  film: "Film title or short synopsis",
  "music-video": "Video title or concept",
  trailer: "Trailer title or release angle",
} as const;

const stills = { song: "velocity", film: "peak", "music-video": "pulse", trailer: "wave" } as const;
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
    <div className={styles.createLayout}>
      <p className="sr-only" role="status">{pending ? "Creating a browser draft…" : ""}</p>
      <section className={styles.createCard} aria-labelledby="studio-brief-title">
        <h2 id="studio-brief-title">Release brief</h2>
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
              placeholder={format ? topicHints[format] : "A working title or a short description"}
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
            <legend>Release language</legend>
            <div className="guest-format-options">
              {sampleLanguage.options.map((code) => (
                <label className="guest-format-option" key={code}>
                  <input type="radio" name="language" value={code} checked={language === code} onChange={() => setLanguage(code)} />
                  {sampleLanguageName[code]}{code === "hi" && <span lang="hi">हिन्दी</span>}
                </label>
              ))}
            </div>
            <p id="guest-language-help" className="guest-setup-note">This preference is saved with the draft. It doesn’t translate your topic or copy.</p>
          </fieldset>
          {error && <p id="guest-create-error" className="guest-error" role="alert">{error.message}</p>}
          <div className="guest-actions">
            <button className="studio-primary" type="submit" disabled={pending}>{pending ? "Saving draft…" : "Create local draft"}</button>
          </div>
          <p className="guest-setup-note">Write your own copy here. No sign-in or provider needed.</p>
        </form>
      </section>

      <aside className={styles.createSummary} aria-labelledby="studio-draft-summary">
        <Image loading="eager" className={styles.study} src={`/landing-tempo/media/${format ? stills[format] : "form"}.webp`}
          width={720} height={405} alt="" unoptimized />
        <h2 id="studio-draft-summary">Draft details</h2>
        {topic.trim() && <p className={styles.workingTitle} dir="auto">{topic}</p>}
        <dl>
          <div><dt>Format</dt><dd>{formatOptions.find(([id]) => id === format)?.[1] ?? "Still deciding"}</dd></div>
          <div><dt>Language</dt><dd>{sampleLanguageName[language]}</dd></div>
          <div><dt>Storage</dt><dd>This browser</dd></div>
        </dl>
        <p>Find this release under Projects. Your private notes and artwork can be added after creation.</p>
        <div className={styles.accountEntry}>
          <h2>Want five title options?</h2>
          <p>Use a verified provider in a separate account session. Your browser draft stays here.</p>
          <Link href="/studio/generate" prefetch={false} target="_blank" rel="noopener noreferrer">
            Open account generation <svg width="14" height="14" viewBox="0 0 16 16" stroke="currentColor" fill="none" aria-hidden="true">
              <path d="M3 13L13 3M4 3h9v9" strokeWidth="1.5" />
            </svg><span className="sr-only"> (opens in a new tab)</span>
          </Link>
        </div>
      </aside>
    </div>
  );
}
