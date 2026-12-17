import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";

import { GuestSample } from "./_landing/GuestSample";
import { landingArtwork } from "./_landing/artwork";
import styles from "./_landing/landing.module.css";

export const metadata: Metadata = {
  title: "Aftercut Studio",
  description: "Prepare titles, descriptions and tags for a film or music release. Review the copy, approve a revision and export the release kit.",
};

const releaseFields = [
  ["Title", "Write the title viewers see on the upload."],
  ["Description", "Tell viewers what they’re about to watch or hear."],
  ["Hashtags", "Review the hashtags that appear with the release copy."],
  ["YouTube tags", "Keep video tags separate from hashtags."],
] as const;

const steps = [
  ["Start with a brief", "Add a working title or a short description. Choose a format if you know it."],
  ["Shape the copy", "Write the title and description, then review the hashtags and video tags."],
  ["Approve the revision", "Check the exact wording you’re handing off. Approve it when it’s ready."],
] as const;

function OpenStudio() {
  return <Link className={styles.primary} href="/studio/new">Open Studio</Link>;
}

function ReleaseProof() {
  return (
    <section className={styles.desk} aria-labelledby="release-kit-title">
      <div className={styles.deskHeader}>
        <h3 id="release-kit-title">The release kit</h3>
        <p>Four fields for the upload</p>
      </div>
      <dl className={styles.deskFields}>
        {releaseFields.map(([label, detail]) => (
          <div key={label}><dt>{label}</dt><dd>{detail}</dd></div>
        ))}
      </dl>
      <p className={styles.deskFoot}>Approve the current revision before export.</p>
    </section>
  );
}

export default function Home() {
  const { hero, handoff } = landingArtwork;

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
        <section className={hero ? styles.hero + " " + styles.heroWithArt : styles.hero} aria-labelledby="landing-title">
          <h1 id="landing-title">The edit is done. <span>Get it ready to release.</span></h1>
          <div className={styles.heroCopy}>
            <p>Write the title, description and tags that go out with your finished film or track. Aftercut is a release desk for freelance filmmakers and musicians.</p>
            <OpenStudio />
            <p className={styles.heroNote}>Start as a guest. No account needed to write a draft.</p>
          </div>
          {hero && (
            <figure className={styles.heroArt}>
              <div className={styles.artFrame}>
                <Image className={styles.photo} src={hero.src} alt={hero.alt} width={hero.width} height={hero.height}
                  unoptimized loading="eager" fetchPriority="high" />
              </div>
              <figcaption>The last take · Editorial artwork</figcaption>
            </figure>
          )}
        </section>

        <section className={styles.workflow} id="workflow" aria-labelledby="workflow-title">
          <div className={styles.workflowCopy}>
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
          </div>
          <ReleaseProof />
        </section>

        <section className={handoff ? styles.handoff + " " + styles.handoffWithArt : styles.handoff} aria-labelledby="handoff-title">
          <div className={styles.handoffCopy}>
            <h2 id="handoff-title">Pass on the copy, not the private work.</h2>
            <p>Copy the approved release kit or download it as TXT, Markdown or JSON. The export contains the four public fields, not your private notes, files or artwork. Export doesn’t upload or publish anything.</p>
          </div>
          {handoff && (
            <figure className={styles.handoffArt}>
              <div className={styles.artFrame}>
                <Image className={styles.photo} src={handoff.src} alt={handoff.alt} width={handoff.width} height={handoff.height}
                  unoptimized loading="lazy" />
              </div>
              <figcaption>The handoff · Editorial artwork</figcaption>
            </figure>
          )}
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
