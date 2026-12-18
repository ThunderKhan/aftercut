"use client";

import { useRef, useState, useSyncExternalStore, type FormEvent } from "react";
import { useRouter } from "next/navigation";

import { createGuestProject, guestStorageMessage } from "@/browser/guest-project-store";
import { sampleLanguage, sampleLanguageName } from "@/services/generation/sample-language";
import { guestProjectDraft, guestProjectFormats, guestTopicLimit, type GuestProject } from "@/services/guest-project";
import { asReleaseContextDraft, contextScalarFields, releaseContextDraft } from "@/services/release-context";

import styles from "./guest-project-create.module.css";

const topicHints = {
  song: "Song title or short premise",
  film: "Film title or short synopsis",
  "music-video": "Video title or concept",
  trailer: "Trailer title or release angle",
} as const;

const privateBriefLimit = contextScalarFields[0][2];
const subscribeReady = () => () => {};
const clientReady = () => true;
const serverReady = () => false;
const formatOptions = [...guestProjectFormats, ["", "Still deciding"] as const];

export function GuestProjectCreate() {
  const router = useRouter();
  const ready = useSyncExternalStore(subscribeReady, clientReady, serverReady);
  const [topic, setTopic] = useState("");
  const [privateBrief, setPrivateBrief] = useState("");
  const [format, setFormat] = useState<NonNullable<GuestProject["type"]> | "">("");
  const [language, setLanguage] = useState<keyof typeof sampleLanguageName>("en");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<{ message: string; field: "topic" | "privateBrief" | null } | null>(null);
  const topicInput = useRef<HTMLInputElement>(null);
  const briefInput = useRef<HTMLTextAreaElement>(null);
  const busy = useRef(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!ready || busy.current) return;
    const draft = guestProjectDraft.safeParse({ topic, language, ...(format ? { type: format } : {}) });
    if (!draft.success) {
      setError({ field: "topic", message: draft.error.issues[0]?.message ?? "Check your project details." });
      topicInput.current?.focus();
      return;
    }
    const context = releaseContextDraft.safeParse({ ...asReleaseContextDraft(), brief: privateBrief });
    if (!context.success) {
      setError({ field: "privateBrief", message: context.error.issues[0]?.message ?? "Check your creative brief." });
      briefInput.current?.focus();
      return;
    }
    busy.current = true;
    setPending(true);
    setError(null);
    try {
      const project = await createGuestProject(draft.data, context.data.brief || undefined);
      router.push("/studio/project/" + project.id);
    } catch (cause) {
      setError({ field: null, message: guestStorageMessage(cause) });
      busy.current = false;
      setPending(false);
    }
  }

  const formatLabel = formatOptions.find(([id]) => id === format)?.[1] ?? "Still deciding";

  return (
    <div className={styles.canvas}>
      <p className="sr-only" role="status">{pending ? "Creating a browser draft…" : ""}</p>
      <section className={styles.brief} aria-labelledby="studio-brief-title">
        <div className={styles.briefHeading}>
          <h2 id="studio-brief-title">Release brief</h2>
          <p>Optional details can come later.</p>
        </div>
        <form method="post" onSubmit={submit} aria-busy={pending} noValidate>
          {/* The brief is IndexedDB-only; even an unhydrated HTML submission must not serialize our text. */}
          <div className="studio-field">
            <label htmlFor="release-topic">Release topic</label>
            <input
              id="release-topic"
              ref={topicInput}
              className={styles.topic}
              type="text"
              required
              dir="auto"
              value={topic}
              onChange={(event) => { setTopic(event.target.value); if (error?.field === "topic") setError(null); }}
              readOnly={!ready || pending}
              aria-invalid={error?.field === "topic" || undefined}
              aria-describedby={error?.field === "topic" ? "studio-topic-help guest-create-error" : "studio-topic-help"}
              placeholder={format ? topicHints[format] : "A working title or a short description"}
              autoComplete="off"
            />
            <div className="guest-field-meta">
              <p id="studio-topic-help">A working title is enough. Up to {guestTopicLimit} characters.</p>
              <span aria-hidden="true" data-over={topic.trim().length > guestTopicLimit || undefined}>{topic.trim().length} / {guestTopicLimit}</span>
            </div>
            {error?.field === "topic" && <p id="guest-create-error" className="guest-error" role="alert">{error.message}</p>}
          </div>

          <div className={`studio-field ${styles.privateField}`}>
            <label htmlFor="release-private-brief">Private creative brief <span className="guest-optional">(optional)</span></label>
            <textarea
              id="release-private-brief"
              ref={briefInput}
              className={styles.privateBrief}
              rows={5}
              dir="auto"
              value={privateBrief}
              onChange={(event) => { setPrivateBrief(event.target.value); if (error?.field === "privateBrief") setError(null); }}
              readOnly={!ready || pending}
              aria-invalid={error?.field === "privateBrief" || undefined}
              aria-describedby={error?.field === "privateBrief" ? "studio-private-brief-help guest-create-error" : "studio-private-brief-help"}
              placeholder="What’s the story, what tone fits, and what should stay out of the public copy?"
              autoComplete="off"
            />
            <div className="guest-field-meta">
              <p id="studio-private-brief-help">Up to {privateBriefLimit} characters. Stays on this device and isn’t added to exports.</p>
              <span aria-hidden="true" data-over={privateBrief.trim().length > privateBriefLimit || undefined}>
                {privateBrief.trim().length} / {privateBriefLimit}
              </span>
            </div>
            {error?.field === "privateBrief" && <p id="guest-create-error" className="guest-error" role="alert">{error.message}</p>}
          </div>
          {error?.field === null && <p id="guest-create-error" className="guest-error" role="alert">{error.message}</p>}
          <div className={styles.toolbar}>
            <div className={styles.options}>
              <fieldset className="guest-format" disabled={!ready || pending}>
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
              <fieldset className="guest-format" disabled={!ready || pending} aria-describedby="guest-language-help">
                <legend>Release language</legend>
                <div className="guest-format-options">
                  {sampleLanguage.options.map((code) => (
                    <label className="guest-format-option" key={code}>
                      <input type="radio" name="language" value={code} checked={language === code} onChange={() => setLanguage(code)} />
                      {sampleLanguageName[code]}{code === "hi" && <span lang="hi">हिन्दी</span>}
                    </label>
                  ))}
                </div>
                <p id="guest-language-help" className={styles.note}>Saved as a preference; it doesn’t translate your copy.</p>
              </fieldset>
            </div>
            <button className="studio-primary" type="submit" disabled={!ready || pending}>
              {pending ? "Saving draft…" : "Create local draft"}
            </button>
          </div>
        </form>
      </section>
      <p className={styles.storageNote}>Your draft stays in this browser. Nothing is uploaded or published.</p>

      <aside className={styles.details} aria-labelledby="studio-draft-summary">
        <h2 id="studio-draft-summary">Draft details</h2>
        <dl className={styles.metadata}>
          <div><dt>Format</dt><dd>{formatLabel}</dd></div>
          <div><dt>Language</dt><dd>{sampleLanguageName[language]}</dd></div>
          <div><dt>Storage</dt><dd>This browser</dd></div>
        </dl>
        <details className={styles.reference}>
          <summary>How to add artwork</summary>
          <p className={styles.note}>
            After creating your draft, open <strong>Brief &amp; artwork</strong> and expand Private release inputs to add a still or extract a palette.
            Artwork stays in this browser.
          </p>
        </details>
      </aside>
    </div>
  );
}
