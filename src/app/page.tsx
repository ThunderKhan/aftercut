import type { Metadata } from "next";
import Link from "next/link";

import { GuestSample } from "./_landing/GuestSample";
import styles from "./_landing/landing.module.css";

export const metadata: Metadata = {
  title: "Aftercut Studio",
  description: "Prepare titles, descriptions and tags for a film or music release. Review the copy, approve a revision and export the release kit.",
};

const releaseFields = [
  ["Title", "Write the title viewers see on the upload."],
  ["Description", "Edit the story people read under the upload."],
  ["Hashtags", "Review the public hashtags together."],
  ["YouTube tags", "Keep video tags separate from hashtags."],
] as const;

const steps = [
  ["Start with a brief", "Add a release topic and, if you know it, a format: song, film, music video or trailer."],
  ["Shape the copy", "Write your title and review the description, hashtags and YouTube tags before the handoff."],
  ["Approve and export", "Approve the current revision, then copy it or download TXT, Markdown or JSON. Aftercut doesn’t publish it."],
] as const;

function OpenStudio() {
  return <Link className={styles.primary} href="/studio/new">Open Studio</Link>;
}

export default function Home() {
  return (
    <div className={styles.page}>
      <a className={styles.skip} href="#content">Skip to content</a>
      <header className={styles.header}>
        <div className={styles.wrap}>
          <Link className={styles.wordmark} href="/" aria-label="Aftercut home">Aftercut<span aria-hidden="true">.</span></Link>
          <nav aria-label="Main" className={styles.nav}>
            <a href="#workflow">How it works</a>
            <Link href="/login" prefetch={false}>Log in</Link>
          </nav>
        </div>
      </header>
      <main className={styles.wrap} id="content" tabIndex={-1}>
        <section className={styles.hero} aria-labelledby="landing-title">
          <h1 id="landing-title">The edit is done. <span>Get it ready to release.</span></h1>
          <div className={styles.heroCopy}>
            <p>A release desk for freelance filmmakers and musicians. Turn a brief into a title, description and tags you can hand off with the finished cut.</p>
            <OpenStudio />
            <p className={styles.heroNote}>Write your own draft as a guest. It stays in this browser.</p>
          </div>
          <section className={styles.desk} aria-labelledby="release-kit-title">
            <div className={styles.deskHeader}>
              <h2 id="release-kit-title">The release kit</h2>
              <p>Four fields for the upload</p>
            </div>
            <dl className={styles.deskFields}>
              {releaseFields.map(([label, detail]) => (
                <div key={label}><dt>{label}</dt><dd>{detail}</dd></div>
              ))}
            </dl>
            <p className={styles.deskFoot}>Approve the current revision before export.</p>
          </section>
        </section>

        <section className={styles.workflow} id="workflow" aria-labelledby="workflow-title">
          <h2 id="workflow-title">From the brief to the handoff.</h2>
          <ol>
            {steps.map(([title, detail]) => (
              <li key={title}>
                <div className={styles.workflowStep}>
                  <h3>{title}</h3>
                  <p>{detail}</p>
                </div>
              </li>
            ))}
          </ol>
        </section>

        <section className={styles.guest} id="guest-preview" aria-labelledby="guest-preview-title">
          <div className={styles.guestIntro}>
            <h2 id="guest-preview-title">Try a small edit.</h2>
            <p>Open a prepared guest example. No account, AI call or saved draft.</p>
          </div>
          <GuestSample />
        </section>
      </main>
      <footer className={styles.footer}>
        <div className={styles.wrap}>
          <p>Aftercut Studio</p>
          <nav aria-label="Footer" className={styles.nav}>
            <Link href="/docs" prefetch={false}>Studio guide</Link>
            <Link href="/studio" prefetch={false}>Your drafts</Link>
          </nav>
        </div>
      </footer>
    </div>
  );
}
