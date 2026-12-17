import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { demoSamples, type DemoKit } from "./samples";
import "./demo.css";

export const metadata: Metadata = {
  title: "Offline release examples | Aftercut",
  description: "Prewritten film and music kits for the guest demo. No project is created and no AI provider is called.",
};

function SampleKit({ sample }: { sample: DemoKit }) {
  const headingId = `demo-${sample.id}-title`;
  return (
    <article
      className="demo-kit"
      id={`demo-${sample.id}-kit`}
      aria-labelledby={headingId}
      data-sample={sample.id}
    >
      <div className="demo-project">
        <figure>
          <div className={`demo-art demo-art--${sample.id}`}>
            <Image
              src={sample.image.src}
              alt={sample.image.alt}
              width={960}
              height={640}
              unoptimized
            />
          </div>
          <figcaption>Original illustration · {sample.medium.toLowerCase()}</figcaption>
        </figure>
        <p className="demo-kicker">{sample.medium} · Fictional project</p>
        <h2 id={headingId}>{sample.name}</h2>
        <p className="demo-brief">{sample.topic}</p>
      </div>

      <section className="demo-kit-copy" aria-labelledby={`demo-${sample.id}-metadata`}>
        <p className="demo-kicker">Prepared sample / YouTube</p>
        <h3 id={`demo-${sample.id}-metadata`}>Release metadata</h3>
        <dl className="demo-metadata">
          <div>
            <dt>Selected title</dt>
            <dd className="demo-selected">{sample.selectedTitle}</dd>
          </div>
          <div>
            <dt>Description</dt>
            <dd className="demo-description">
              {sample.descriptions.map((paragraph) => <p key={paragraph}>{paragraph}</p>)}
            </dd>
          </div>
          <div>
            <dt>Hashtags</dt>
            <dd>
              <ul className="demo-chips" aria-label="Hashtags">
                {sample.hashtags.map((hashtag) => <li key={hashtag}>{hashtag}</li>)}
              </ul>
            </dd>
          </div>
          <div>
            <dt>Video tags</dt>
            <dd>
              <ul className="demo-chips demo-video-tags" aria-label="Video tags">
                {sample.tags.map((tag) => <li key={tag}>{tag}</li>)}
              </ul>
            </dd>
          </div>
        </dl>

        <details className="demo-alternatives">
          <summary>Compare title strategies</summary>
          <ol>
            {sample.strategies.map(({ strategy, title, why }) => (
              <li key={strategy}>
                <div className="demo-kicker">{strategy}</div>
                <strong>{title}</strong>
                <p>{why}</p>
              </li>
            ))}
          </ol>
        </details>
      </section>
    </article>
  );
}

const samples = Object.values(demoSamples);

export default function DemoPage() {
  return (
    <div className="demo-page">
      <a className="demo-skip" href="#demo-main">Skip to content</a>
      <header className="demo-header">
        <Link href="/" prefetch={false} className="demo-wordmark" aria-label="Aftercut home">
          AFTERCUT<span aria-hidden="true">.</span>
        </Link>
        <Link href="/studio/new" prefetch={false} className="demo-studio">
          Open Guest Studio <span aria-hidden="true">↗</span>
        </Link>
      </header>

      <main className="demo-main" id="demo-main" tabIndex={-1}>
        <div className="demo-lead">
          <p className="demo-kicker demo-status"><span aria-hidden="true" /> Offline sample</p>
          <h1>Before it goes<br className="demo-mobile-break" /> live.</h1>
          <p className="demo-subtitle">
            Explore two fictional releases written for the guest demo. Viewing them won’t
            create or change a project.
          </p>
        </div>

        <fieldset className="demo-projects">
          <legend className="demo-visually-hidden">Choose a fictional project</legend>
          {samples.map((sample) => (
            <input
              key={sample.id}
              className="demo-choice"
              type="radio"
              name="demo-sample"
              id={`demo-choice-${sample.id}`}
              aria-controls={`demo-${sample.id}-kit`}
              defaultChecked={sample.id === "film"}
            />
          ))}
          <div className="demo-picker">
            {samples.map((sample) => (
              <label className={`demo-option demo-option--${sample.id}`} htmlFor={`demo-choice-${sample.id}`} key={sample.id}>
                <span className="demo-option-index" aria-hidden="true">{sample.number}</span>
                <span>
                  <span className="demo-option-name">{sample.name}</span>
                  <span className="demo-option-kind">{sample.medium}</span>
                </span>
                <span className="demo-option-indicator" aria-hidden="true" />
              </label>
            ))}
          </div>
          <div className="demo-panes">
            {samples.map((sample) => <SampleKit key={sample.id} sample={sample} />)}
          </div>
        </fieldset>
      </main>
    </div>
  );
}
