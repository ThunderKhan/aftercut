import type { Metadata } from "next";
import Link from "next/link";
import { InferenceIdentity } from "@/components/inference-identity/InferenceIdentity";
import { GuideSearch } from "./guide-search";
import { guideIndex, guides } from "./guidebook";
import styles from "./guide.module.css";

export const metadata: Metadata = {
  title: "The Aftercut field guide",
  description: "Start a guest release, review your local copy, and learn what Aftercut keeps and exports.",
};

export default function DocsPage() {
  return (
    <div className={styles.page}>
      <a className={styles.skip} href="#docs-main">Skip to guide</a>
      <header className={styles.header}>
        <Link className={styles.wordmark} href="/" prefetch={false} aria-label="Aftercut home">
          AFTERCUT<span aria-hidden="true">.</span>
        </Link>
        <Link className={styles.studio} href="/studio" prefetch={false}>Open Studio <span aria-hidden="true">↗</span></Link>
      </header>
      <main className={styles.main} id="docs-main" tabIndex={-1}>
        <section className={styles.hero} aria-labelledby="docs-title">
          <p className={styles.caption}><span className={styles.dot} aria-hidden="true" /> Help / Guest Studio</p>
          <h1 id="docs-title">The Aftercut <em>field guide.</em></h1>
          <p>From a first draft to copy you’re ready to share. Here’s what you can do in Guest Studio, with no account or AI provider needed.</p>
          <Link href="/demo" className={styles.sample} prefetch={false}>See a fictional release <span aria-hidden="true">↗</span></Link>
        </section>
        <div className={styles.layout}>
          <GuideSearch index={guideIndex} />
          <div className={styles.articles}>
            {guides.map(({ id, title, summary, entries, link }, number) => (
              <section className={styles.chapter} id={id} tabIndex={-1} aria-labelledby={`${id}-title`} key={id}>
                <p className={styles.chapterNo} aria-hidden="true">{String(number + 1).padStart(2, "0")}</p>
                <h2 id={`${id}-title`}><a href={`#${id}`}>{title}<span aria-hidden="true">#</span></a></h2>
                <p className={styles.summary}>{summary}</p>
                <dl className={styles.entries}>
                  {entries.map(({ title, text }) => (
                    <div key={title}><dt>{title}</dt><dd>{text}</dd></div>
                  ))}
                </dl>
                {id === "providers" && (
                  <aside className={styles.identity} aria-label="Offline model identity example">
                    <p className={styles.caption}>Identity example / Not a connection status</p>
                    <InferenceIdentity hostId="groq" rawModelId="openai/gpt-oss-20b" theme="light" />
                  </aside>
                )}
                {link && <Link className={styles.chapterLink} href={link.href} prefetch={false}>{link.label} <span aria-hidden="true">↗</span></Link>}
              </section>
            ))}
          </div>
        </div>
      </main>
      <footer className={styles.footer}>
        <p>AFTERCUT / Field guide</p>
        <Link href="/studio" prefetch={false}>Back to Studio <span aria-hidden="true">↗</span></Link>
      </footer>
    </div>
  );
}
