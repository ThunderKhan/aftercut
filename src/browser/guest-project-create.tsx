"use client";

import { useEffect, useRef, useState, useSyncExternalStore, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";

import { StudioFrame } from "@/app/studio/studio-frame";
import { useGuestDraftExit } from "@/browser/guest-draft-exit";
import { createGuestProject, guestStorageMessage } from "@/browser/guest-project-store";
import { prepareArtwork } from "@/browser/prepare-artwork";
import { StudioRecentDrafts } from "@/browser/studio-recent-drafts";
import { artworkErrorMessage } from "@/services/artwork";
import { sampleLanguage, sampleLanguageName } from "@/services/generation/sample-language";
import { guestProjectDraft, guestProjectFormats, guestTopicLimit, type GuestProject } from "@/services/guest-project";
import { asReleaseContextDraft, contextScalarFields, releaseContextDraft } from "@/services/release-context";

import styles from "./guest-project-create.module.css";

const topicHints = { song: "Song title or short premise", film: "Film title or short synopsis",
  "music-video": "Video title or concept", trailer: "Trailer title or release angle" } as const;
const privateBriefLimit = contextScalarFields[0][2];
const subscribeReady = () => () => {};
const clientReady = () => true;
const serverReady = () => false;

type Reference = { name: string; prepared: Awaited<ReturnType<typeof prepareArtwork>> & { resized: Blob } };

function ReferenceStill({ blob }: { blob: Blob }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const target = canvas.current;
    if (!target) return;
    let active = true;
    void createImageBitmap(blob).then(bitmap => {
      try {
        if (!active) return;
        target.width = bitmap.width;
        target.height = bitmap.height;
        target.getContext("2d")?.drawImage(bitmap, 0, 0);
      } finally {
        bitmap.close();
      }
    }).catch(() => {});
    return () => { active = false; target.width = target.height = 0; };
  }, [blob]);
  return <canvas ref={canvas} className={styles.thumbnail} role="img" aria-label="Selected reference still" />;
}

export function GuestProjectCreate() {
  const router = useRouter();
  const ready = useSyncExternalStore(subscribeReady, clientReady, serverReady);
  const [topic, setTopic] = useState("");
  const [privateBrief, setPrivateBrief] = useState("");
  const [format, setFormat] = useState<NonNullable<GuestProject["type"]> | "">("");
  const [language, setLanguage] = useState<keyof typeof sampleLanguageName>("en");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<{ message: string; field: "topic" | "privateBrief" | null } | null>(null);
  const [reference, setReference] = useState<Reference | null>(null);
  const [previewOpen, setPreviewOpen] = useState(true);
  const [keepStill, setKeepStill] = useState(false);
  const [preparing, setPreparing] = useState(false);
  const [artworkError, setArtworkError] = useState("");
  const heading = useRef<HTMLHeadingElement>(null);
  const topicInput = useRef<HTMLInputElement>(null);
  const briefInput = useRef<HTMLTextAreaElement>(null);
  const fileInput = useRef<HTMLInputElement>(null);
  const attach = useRef<HTMLButtonElement>(null);
  const busy = useRef(false);
  const selection = useRef(0);
  const reading = useRef(false);
  useEffect(() => () => { selection.current += 1; }, []);
  const draftExit = useGuestDraftExit({
    dirty: Boolean(topic.trim() || privateBrief.trim() || format || language !== "en" || reference || preparing),
    heading, guardDocument: true,
    description: "Your release details and any selected reference will be lost. Keep editing to save this draft first.",
  });

  async function chooseReference(file: File) {
    const version = ++selection.current;
    reading.current = true;
    setPreparing(true);
    setArtworkError("");
    try {
      const prepared = await prepareArtwork(file, "keep-resized");
      if (selection.current !== version) return;
      if (!prepared.resized) {
        setArtworkError("Could not prepare the reference still.");
        return;
      }
      setReference({ name: file.name, prepared: { ...prepared, resized: prepared.resized } });
      setKeepStill(false);
      setPreviewOpen(true);
    } catch (cause) {
      if (selection.current === version) setArtworkError(artworkErrorMessage(cause));
    } finally {
      if (selection.current === version) { reading.current = false; setPreparing(false); }
    }
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!ready || busy.current || reading.current) return;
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
      const project = await createGuestProject(draft.data, context.data.brief,
        reference ? { prepared: reference.prepared, keepImage: keepStill } : undefined);
      draftExit.allowExit();
      router.push("/studio/project/" + project.id);
    } catch (cause) {
      setError({ field: null, message: guestStorageMessage(cause) });
      busy.current = false;
      setPending(false);
    }
  }

  const composer = (
    <div className={styles.canvas}>
      <p className="sr-only" role="status">{pending ? "Saving this draft in your browser…" : ""}</p>
      <section className={styles.composer} aria-labelledby="studio-brief-title">
        <form method="post" onSubmit={submit} aria-busy={pending} noValidate>
          {/* This form writes only to IndexedDB. Text and files have no native form names. */}
          <div className={styles.writing}>
            <div className={styles.briefTop}>
              <h2 id="studio-brief-title">Release brief</h2>
              <div className={styles.topicGroup}>
                <label htmlFor="release-topic">Release topic</label>
                <input id="release-topic" ref={topicInput} type="text" required dir="auto" value={topic}
                  onChange={event => { setTopic(event.currentTarget.value); if (error?.field === "topic") setError(null); }}
                  readOnly={!ready || pending} aria-invalid={error?.field === "topic" || undefined}
                  aria-describedby={error?.field === "topic" ? "studio-topic-help guest-create-error" : "studio-topic-help"}
                  placeholder={format ? topicHints[format] : "A working title"} autoComplete="off" />
                <p id="studio-topic-help" className="sr-only">From 1 to {guestTopicLimit} characters.</p>
              </div>
            </div>
            {error?.field === "topic" && <p id="guest-create-error" className="guest-error" role="alert">{error.message}</p>}
            <label className={styles.briefLabel} htmlFor="release-private-brief">Private creative brief</label>
            <textarea id="release-private-brief" ref={briefInput} rows={5} dir="auto" value={privateBrief}
              onChange={event => { setPrivateBrief(event.currentTarget.value); if (error?.field === "privateBrief") setError(null); }}
              readOnly={!ready || pending} aria-invalid={error?.field === "privateBrief" || undefined}
              aria-describedby={error?.field === "privateBrief" ? "studio-private-brief-help guest-create-error" : "studio-private-brief-help"}
              placeholder="What’s the story, what tone fits, and what should stay out of the public copy?" autoComplete="off" />
            <p id="studio-private-brief-help" className={styles.hint}>Optional · {privateBrief.trim().length} / {privateBriefLimit}</p>
            {error && error.field !== "topic" && <p id="guest-create-error" className="guest-error" role="alert">{error.message}</p>}
          </div>
          <div className={styles.toolbar}>
            <div className={styles.controls}>
              <input ref={fileInput} className="sr-only" tabIndex={-1} type="file" aria-label="Reference still"
                accept="image/png,image/jpeg,.png,.jpg,.jpeg" disabled={!ready || pending}
                onChange={event => { const file = event.currentTarget.files?.item(0); event.currentTarget.value = "";
                  if (file) void chooseReference(file); }} />
              <button ref={attach} type="button" className={styles.control} onClick={() => fileInput.current?.click()}
                disabled={!ready || pending} aria-describedby="studio-reference-help">
                <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.6">
                  <path d="m8 13 5.8-5.8a2 2 0 1 1 2.8 2.8l-7.2 7.2a3.4 3.4 0 0 1-4.8-4.8L13 4a4.6 4.6 0 0 1 6.5 6.5l-8.5 8.5"/>
                </svg>{reference ? "Replace reference" : "Attach reference"}
              </button>
              <label className="sr-only" htmlFor="studio-create-format">Release format</label>
              <select id="studio-create-format" className={styles.control} value={format} disabled={!ready || pending}
                onChange={event => {
                  const chosen = guestProjectFormats.find(([id]) => id === event.currentTarget.value);
                  setFormat(chosen?.[0] ?? "");
                }}>
                <option value="">Release format</option>
                {guestProjectFormats.map(([id, label]) => <option key={id} value={id}>{label}</option>)}
              </select>
              <label className="sr-only" htmlFor="studio-create-language">Release language</label>
              <select id="studio-create-language" className={styles.control} value={language} disabled={!ready || pending}
                onChange={event => setLanguage(event.currentTarget.value === "hi" ? "hi" : "en")}>
                {sampleLanguage.options.map(code => <option key={code} value={code}>{sampleLanguageName[code]}</option>)}
              </select>
            </div>
            <div className={styles.submit}>
              <Link className={styles.suggestions} href="/studio/generate" target="_blank" rel="noopener noreferrer"
                prefetch={false} aria-describedby="studio-suggestion-help">
                Suggest titles<span aria-hidden="true">↗</span><span className="sr-only"> (opens in a new tab)</span>
              </Link>
              <button className="studio-primary" type="submit" disabled={!ready || pending || preparing}>
                {pending ? "Saving draft…" : "Write it myself"} <span aria-hidden="true">→</span>
              </button>
            </div>
          </div>
        </form>
      </section>
      <p id="studio-reference-help" className="sr-only">Optional PNG or JPEG. Up to 5 MiB and 12 megapixels.</p>
      <p id="studio-suggestion-help" className="sr-only">Uses a separate account workflow. Sign in and verify a provider first. No draft text or file is sent from here.</p>
      <p className={styles.privacy}>
        Notes and files stay in this browser. Suggest titles opens a new tab without copying your draft.
      </p>

      {preparing && <p role="status" className={styles.hint}>Preparing reference on this device…</p>}
      {artworkError && <p role="alert" className="guest-error">{artworkError}</p>}
      {reference && (
        <section className={styles.reference} aria-labelledby="studio-reference-title">
          <div id="studio-reference-image" hidden={!previewOpen}>{previewOpen && <ReferenceStill blob={reference.prepared.resized} />}</div>
          <div className={styles.referenceDetails}>
            <h2 id="studio-reference-title">Optional reference</h2>
            <p dir="auto" className={styles.filename}>{reference.name}</p>
            <div id="studio-reference-retention" hidden={!previewOpen}>
              <label className={styles.retention}>
                <input type="checkbox" checked={keepStill} disabled={pending || preparing}
                  onChange={event => setKeepStill(event.currentTarget.checked)} />
                Keep a resized still with this draft
              </label>
            </div>
            <p className={styles.hint}>{keepStill ? "Only the resized image and its colors will be saved." : "Only colors will be saved."}</p>
          </div>
          <div className={styles.referenceActions}>
            <button type="button" className={styles.control} aria-expanded={previewOpen} aria-controls="studio-reference-image studio-reference-retention"
              onClick={() => setPreviewOpen(value => !value)}>{previewOpen ? "Hide reference" : "Show reference"}</button>
            <button type="button" className={styles.suggestions} disabled={pending || preparing} onClick={() => {
              selection.current += 1; setReference(null); setKeepStill(false); setArtworkError("");
              attach.current?.focus();
            }}>Remove</button>
          </div>
        </section>
      )}
    </div>
  );

  return (
    <div className={styles.surface}>
      <StudioFrame compact surface="new" headingRef={heading} recentDrafts={<StudioRecentDrafts />}
        beforeIntro={
          <ol className={styles.steps} aria-label="Release progress" role="list">
            <li aria-current="step"><span aria-hidden="true">01</span>Brief</li>
            <li><span aria-hidden="true">02</span>Titles &amp; copy</li>
            <li><span aria-hidden="true">03</span>Review &amp; export</li>
          </ol>
        }
        introEyebrow="New release" toolbarStatus="Not yet saved" title="What are you making?"
        lead="Start with a working title. Add a private brief if you like."
        actionHref="/studio/projects" actionLabel="Back to projects"
        onProjectExit={(event, href) => {
          if (busy.current) event.preventDefault();
          else draftExit.guardExit(event, href);
        }}>
        {draftExit.prompt}
        {composer}
      </StudioFrame>
    </div>
  );
}
