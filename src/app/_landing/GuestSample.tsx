"use client";

import { useRef, useState, type FormEvent } from "react";

import styles from "./landing.module.css";

// Prepared copy for this one preview. No provider, project or account modules.
const example = {
  title: "Sunroom Session | Live acoustic set",
  description: "An acoustic performance recorded in a single take. A voice and a guitar, with the room left in.",
  hashtags: "#LiveSession #Acoustic",
  tags: "acoustic performance, live session",
} as const;

type Review = { title: string; description: string };

export function GuestSample() {
  const [title, setTitle] = useState<string>(example.title);
  const [description, setDescription] = useState<string>(example.description);
  const [review, setReview] = useState<Review | null>(null);
  const [notice, setNotice] = useState("");
  const [invalid, setInvalid] = useState<"title" | "description" | null>(null);
  const titleField = useRef<HTMLInputElement>(null);
  const descriptionField = useRef<HTMLTextAreaElement>(null);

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
    setReview({ title: reviewedTitle, description: reviewedDescription });
    setNotice("Sample copy ready to review below. Nothing was saved.");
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
    <details className={styles.sample}>
      <summary>Try the guest sample</summary>
      <div className={styles.sampleBody}>
        <p>Prepared example: a fictional acoustic session. Edits stay in this tab.</p>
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
            <h3 id="guest-sample-review">Sample review</h3>
            <dl>
              <div><dt>Title</dt><dd dir="auto">{review.title}</dd></div>
              <div><dt>Description</dt><dd dir="auto">{review.description}</dd></div>
              <div><dt>Hashtags</dt><dd>{example.hashtags}</dd></div>
              <div><dt>YouTube tags</dt><dd>{example.tags}</dd></div>
            </dl>
          </section>
        )}
      </div>
    </details>
  );
}
