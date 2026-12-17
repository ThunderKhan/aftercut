import type { Metadata } from "next";
import Link from "next/link";
import "./studio-entry.css";

export const metadata: Metadata = {
  title: "Studio entry | Aftercut",
  description: "Aftercut studio entry design specimen.",
};

export default function StudioEntry() {
  return (
    <div className="studio-entry">
      <a className="studio-skip" href="#studio-main">Skip to content</a>

      <header className="studio-header">
        <Link className="studio-wordmark" href="/" aria-label="Aftercut home">
          AFTERCUT<span aria-hidden="true">.</span>
        </Link>
        <a className="studio-primary" href="#release-topic">
          Enter a topic<span aria-hidden="true">↗</span>
        </a>
      </header>

      <main className="studio-main" id="studio-main" tabIndex={-1} aria-labelledby="studio-title">
        <div className="studio-intro">
          <p className="studio-eyebrow"><span aria-hidden="true" /> Release studio</p>
          <h1 className="studio-title" id="studio-title">Start with<br className="studio-title-break" /> the story.</h1>
          <p className="studio-lead">The project is finished. Give the release a place to begin.</p>
        </div>

        <div className="studio-specimen">
          <section className="studio-brief" aria-labelledby="studio-brief-title">
            <p className="studio-marker">01 / Your brief</p>
            <h2 id="studio-brief-title">Name the project.</h2>
            <div className="studio-field">
              <label htmlFor="release-topic">Release topic</label>
              <input
                id="release-topic"
                type="text"
                name="topic"
                maxLength={160}
                aria-describedby="studio-topic-help"
                placeholder="e.g. Night Ferry, a short film"
              />
              <p id="studio-topic-help">Type a project title or a short description. This preview doesn’t save or generate anything.</p>
            </div>
          </section>

          <section className="studio-preview" aria-labelledby="studio-preview-title">
            <div className="studio-preview-bar">
              <p>Workspace preview</p>
              <span>Sample</span>
            </div>
            <p className="studio-preview-index" aria-hidden="true">02<span> / 02</span></p>
            <h2 id="studio-preview-title">The release desk.</h2>
            <p>A dark workspace surface, tested with labels and normal-size text.</p>
          </section>
        </div>
      </main>
    </div>
  );
}
