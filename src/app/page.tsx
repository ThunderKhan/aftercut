import Image from "next/image";
import Link from "next/link";
import { KitOutline } from "@/browser/kit-outline";
import { LandingNavigation } from "@/browser/landing-navigation";
import { demoSamples } from "./demo/samples";
import "./landing.css";

const film = demoSamples.film;

function Arrow({ diagonal = false }: { diagonal?: boolean }) {
  return (
    <svg aria-hidden="true" viewBox="0 0 16 16" width="16" height="16">
      <path
        d={diagonal ? "M4 12 12 4M5 4h7v7" : "M2.5 8h11M8.5 3l5 5-5 5"}
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
        fill="none"
      />
    </svg>
  );
}

export default function Home() {
  return (
    <div className="ac16">
      <a className="ac16-skip" href="#landing-main">Skip to content</a>
      <LandingNavigation />
      <main id="landing-main" tabIndex={-1}>
        <section className="ac16-container ac16-hero" aria-labelledby="landing-title">
          <div className="ac16-hero-copy">
            <h1 id="landing-title">The cut is locked.<br />Finish the release.</h1>
            <p className="ac16-hero-description">
              A workspace for the titles, descriptions and tags that go out with your film or record.
              You decide what makes the final cut.
            </p>
            <div className="ac16-actions">
              <Link href="/studio/new" className="ac16-button ac16-button--primary" prefetch={false}>
                Open studio <Arrow diagonal />
              </Link>
              <Link href="/demo" className="ac16-text-link" prefetch={false}>
                View offline sample <Arrow />
              </Link>
            </div>
          </div>

          <figure className="ac16-contact-print">
            <div className="ac16-print-board">
              <picture className="ac16-print-plate" aria-hidden="true">
                <source media="(max-width: 42rem)" srcSet="/landing/release-board-close.svg" />
                <Image
                  src="/landing/release-board-wide.svg"
                  alt=""
                  width={1200}
                  height={720}
                  unoptimized
                  loading="eager"
                />
              </picture>
              <div className="ac16-print-still">
                <Image src={film.image.src} alt={film.image.alt} width={960} height={640} loading="eager" unoptimized />
              </div>
            </div>
            <figcaption><strong>{film.name}</strong><span>Fictional short film · Original illustration</span></figcaption>
          </figure>
        </section>

        <section className="ac16-workflow" id="release-workflow" aria-labelledby="workflow-title" tabIndex={-1}>
          <div className="ac16-container ac16-workflow-inner">
            <div className="ac16-workflow-lead">
              <h2 id="workflow-title">A release has its own edit</h2>
              <KitOutline />
            </div>
            <ol className="ac16-steps" role="list">
              <li><span aria-hidden="true">01</span><div><h3>Write the brief</h3><p>Describe the work, who it’s for, and what to leave out.</p></div></li>
              <li><span aria-hidden="true">02</span><div><h3>Choose the angle</h3><p>A title can lead with the genre, the feeling, or just the name.</p></div></li>
              <li><span aria-hidden="true">03</span><div><h3>Review what goes out</h3><p>Keep the right facts in view before copying or downloading the approved kit.</p></div></li>
            </ol>
          </div>
        </section>

        <section className="ac16-container ac16-example" id="release-example" aria-labelledby="example-title" tabIndex={-1}>
          <header className="ac16-example-head">
            <div>
              <h2 id="example-title">What goes with the frame</h2>
              <p>A prewritten release for the fictional short <em>{film.name}</em>.</p>
            </div>
            <Link href="/demo" className="ac16-text-link" prefetch={false}>View offline sample <Arrow /></Link>
          </header>

          <div className="ac16-splice">
            <figure className="ac16-splice-still">
              <Image src={film.image.src} alt={film.image.alt} width={960} height={640} unoptimized />
              <figcaption><strong>The brief</strong><p>{film.topic}</p></figcaption>
            </figure>
            <div className="ac16-cut" aria-hidden="true"><span /></div>
            <dl className="ac16-splice-copy">
              <div><dt>Selected title</dt><dd>{film.selectedTitle}</dd></div>
              <div><dt>Description</dt><dd>{film.descriptions[0]}</dd></div>
              <div><dt>Hashtags</dt><dd><ul role="list" aria-label="Hashtags">{film.hashtags.map((tag) => <li key={tag}>{tag}</li>)}</ul></dd></div>
              <div><dt>Video tags</dt><dd><ul role="list" aria-label="Video tags">{film.tags.map((tag) => <li key={tag}>{tag}</li>)}</ul></dd></div>
            </dl>
          </div>
        </section>

        <section className="ac16-container ac16-close" aria-labelledby="close-title">
          <div><h2 id="close-title">Bring your next cut</h2><p>Start a draft in your browser, or look through a fictional kit first.</p></div>
          <Link href="/studio/new" className="ac16-button ac16-button--primary" prefetch={false}>Open studio <Arrow diagonal /></Link>
        </section>
      </main>

      <footer className="ac16-footer">
        <div className="ac16-container">
          <div className="ac16-footer-inner">
            <p>Release prep for film and music<br />Open source · MIT</p>
            <nav aria-label="Footer navigation">
              <Link href="/studio/new" prefetch={false}>Open studio</Link>
              <Link href="/demo" prefetch={false}>View offline sample</Link>
              <a href="https://github.com/ThunderKhan/aftercut">View on GitHub <Arrow diagonal /></a>
            </nav>
          </div>
          <div className="ac16-footer-mark" aria-hidden="true">AFTERCUT</div>
        </div>
      </footer>
    </div>
  );
}
