"use client";

import { useEffect, useRef, useState, useSyncExternalStore, type FormEvent } from "react";

import styles from "./landing.module.css";

// Prepared copy for this one preview. No provider, project or account modules.
const example = {
  title: "Sunroom Session | Live acoustic set",
  description: "An acoustic performance recorded in a single take. A voice and a guitar, with the room left in.",
  hashtags: "#LiveSession #Acoustic",
  tags: "acoustic performance, live session",
} as const;

type Review = { title: string; description: string };

// Before hydration the disclosure is useful without exposing a native
// submission that could reload the page and discard what someone typed.
const subscribeEditor = () => () => undefined;
const clientEditor = () => true;
const serverEditor = () => false;

function SampleFields({ title, description }: Review) {
  return (
    <dl>
      <div><dt>Title</dt><dd dir="auto">{title}</dd></div>
      <div><dt>Description</dt><dd dir="auto">{description}</dd></div>
      <div><dt>Hashtags</dt><dd>{example.hashtags}</dd></div>
      <div><dt>YouTube tags</dt><dd>{example.tags}</dd></div>
    </dl>
  );
}

function SampleEditor() {
  const [title, setTitle] = useState<string>(example.title);
  const [description, setDescription] = useState<string>(example.description);
  const [review, setReview] = useState<Review | null>(null);
  const [notice, setNotice] = useState("");
  const [invalid, setInvalid] = useState<"title" | "description" | null>(null);
  const titleField = useRef<HTMLInputElement>(null);
  const descriptionField = useRef<HTMLTextAreaElement>(null);
  const reviewHeading = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    // Only a valid, explicit Review creates this result.
    if (review) reviewHeading.current?.focus();
  }, [review]);

  function showReview(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const reviewedTitle = title.trim();
    const reviewedDescription = description.trim();
    if (!reviewedTitle || !reviewedDescription) {
      setReview(null);
      setInvalid(!reviewedTitle ? "title" : "description");
      setNotice(!reviewedTitle ? "Enter a title to preview the copy." : "Enter a description to preview the copy.");
      (!reviewedTitle ? titleField.current : descriptionField.current)?.focus();
      return;
    }
    setInvalid(null);
    setNotice("");
    setReview({ title: reviewedTitle, description: reviewedDescription });
  }

  function clearReview() {
    setInvalid(null);
    setReview(null);
    setNotice("");
  }

  function reset() {
    setTitle(example.title);
    setDescription(example.description);
    clearReview();
    setNotice("Prepared sample restored.");
  }

  return (
    <>
      <form className={styles.sampleForm} onSubmit={showReview}>
        <div className={styles.sampleField}>
          <label htmlFor="guest-sample-title">Title</label>
          <input ref={titleField} id="guest-sample-title" value={title} required maxLength={100}
            aria-invalid={invalid === "title" || undefined} aria-describedby={invalid === "title" ? "guest-sample-notice" : undefined}
            onChange={(event) => { setTitle(event.target.value); clearReview(); }} />
        </div>
        <div className={styles.sampleField}>
          <label htmlFor="guest-sample-description">Description</label>
          <textarea ref={descriptionField} id="guest-sample-description" value={description} required maxLength={5000} rows={3}
            aria-invalid={invalid === "description" || undefined}
            aria-describedby={invalid === "description" ? "guest-sample-notice" : undefined}
            onChange={(event) => { setDescription(event.target.value); clearReview(); }} />
        </div>
        <div className={styles.sampleActions}>
          <button type="submit" className={styles.reviewButton}>Review sample copy</button>
          <button type="button" className={styles.reset} onClick={reset}>Reset sample</button>
        </div>
      </form>
      <p className={styles.sampleNotice} id="guest-sample-notice" role="status">{notice}</p>
      {review && (
        <section className={styles.review} aria-labelledby="guest-sample-review">
          <h3 id="guest-sample-review" ref={reviewHeading} tabIndex={-1}>Sample review</h3>
          <p className={styles.reviewNote}>Sample copy ready to review below. Nothing was saved.</p>
          <SampleFields {...review} />
          <div className={styles.sampleActions}>
            <button type="button" className={styles.reset} onClick={() => titleField.current?.focus()}>Back to editing</button>
          </div>
        </section>
      )}
    </>
  );
}

export function GuestSample() {
  const editingReady = useSyncExternalStore(subscribeEditor, clientEditor, serverEditor);
  return (
    <details className={styles.sample}>
      <summary>Try the guest sample</summary>
      <div className={styles.sampleBody}>
        <p>Prepared example: a fictional acoustic session. Edits stay in this tab.</p>
        {editingReady ? <SampleEditor /> : (
          <section className={styles.review} aria-labelledby="guest-sample-prepared">
            <h3 id="guest-sample-prepared">Prepared copy</h3>
            <p className={styles.reviewNote}>You can read the prepared copy here. JavaScript is needed to edit it.</p>
            <SampleFields title={example.title} description={example.description} />
          </section>
        )}
      </div>
    </details>
  );
}
