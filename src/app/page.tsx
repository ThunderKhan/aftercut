import Image from "next/image";
import Link from "next/link";
import { KitOutline } from "@/browser/kit-outline";
import { LandingNavigation } from "@/browser/landing-navigation";
import { demoSamples } from "./demo/samples";
import "./landing.css";

const film = demoSamples.film;
const music = demoSamples.music;

export default function Home() {
  return (
    <div className="ac16">
      <a className="ac16-skip" href="#landing-main">Skip to content</a>
      <LandingNavigation />
      <main id="landing-main" tabIndex={-1}>
        <section className="ac16-hero" aria-labelledby="landing-title">
          <div className="ac16-container ac16-hero-copy">
            <p className="ac16-kicker ac16-hero-label"><i aria-hidden="true" /> Release workspace</p>
            <h1 id="landing-title"><span>The film is finished.</span><span>The work isn’t.</span></h1>
            <p className="ac16-hero-description">Prepare the titles, descriptions and tags that go out with a film, record or campaign. Keep the final word.</p>
            <div className="ac16-actions">
              <Link href="/studio/new" className="ac16-button ac16-button--primary" prefetch={false}>Open studio <span aria-hidden="true">↗</span></Link>
              <Link href="/demo" className="ac16-button ac16-button--secondary" prefetch={false}>View offline sample</Link>
            </div>
          </div>

          <figure className="ac16-reel">
            <div className="ac16-reel-row">
              <div className="ac16-frame ac16-frame--left" aria-hidden="true">
                <Image src={film.image.src} alt="" width={960} height={640} unoptimized />
              </div>
              <div className="ac16-frame ac16-frame--main">
                <picture>
                  <source media="(max-width: 42rem)" srcSet="/landing/release-board-close.svg" />
                  <Image
                    src="/landing/release-board-wide.svg"
                    alt="A cream film strip cuts through an orange and charcoal release board."
                    width={1200}
                    height={720}
                    unoptimized
                    loading="eager"
                  />
                </picture>
              </div>
              <div className="ac16-frame ac16-frame--right" aria-hidden="true">
                <Image src={music.image.src} alt="" width={960} height={640} unoptimized />
              </div>
            </div>
            <figcaption>Original artwork for fictional releases.</figcaption>
          </figure>
        </section>

        <section className="ac16-container ac16-workflow" id="release-workflow" aria-labelledby="workflow-title" tabIndex={-1}>
          <div>
            <p className="ac16-kicker">The last mile</p>
            <h2 id="workflow-title">From a brief<br />to a release kit.</h2>
            <KitOutline />
          </div>
          <ol className="ac16-steps" role="list">
            <li><span aria-hidden="true">01</span><div><h3>Set the brief.</h3><p>Name the project, choose an audience, and note what you don’t want to reveal.</p></div></li>
            <li><span aria-hidden="true">02</span><div><h3>Find the right title.</h3><p>Try different approaches before choosing the one that fits the work.</p></div></li>
            <li><span aria-hidden="true">03</span><div><h3>Review before it goes out.</h3><p>Confirm the claims, then take the copy you want to publish.</p></div></li>
          </ol>
        </section>

        <section className="ac16-container ac16-example" id="release-example" aria-labelledby="example-title" tabIndex={-1}>
          <div className="ac16-example-top">
            <div>
              <p className="ac16-kicker">Fictional project · Offline sample</p>
              <h2 id="example-title">A release in practice.</h2>
            </div>
            <Link href="/demo" className="ac16-button ac16-button--secondary" prefetch={false}>View offline sample <span aria-hidden="true">↗</span></Link>
          </div>

          <div className="ac16-example-grid">
            <div className="ac16-example-image">
              <Image src={film.image.src} alt={film.image.alt} width={960} height={640} unoptimized />
              <span className="ac16-example-caption">{film.name} <span>{film.medium}</span></span>
            </div>
            <dl className="ac16-example-sheet">
              <div><dt>Brief</dt><dd>{film.topic}</dd></div>
              <div><dt>Selected title</dt><dd>{film.selectedTitle}</dd></div>
              <div><dt>Hashtags</dt><dd><ul role="list" aria-label="Hashtags">{film.hashtags.map((tag) => <li key={tag}>{tag}</li>)}</ul></dd></div>
              <div><dt>Video tags</dt><dd><ul role="list" aria-label="Video tags">{film.tags.map((tag) => <li key={tag}>{tag}</li>)}</ul></dd></div>
            </dl>
          </div>
        </section>
      </main>

      <footer className="ac16-container ac16-footer">
        <div className="ac16-footer-inner">
          <div>
            <strong>Aftercut</strong>
            <p>An open-source release workspace for creative teams.</p>
          </div>
          <nav aria-label="Footer navigation">
            <Link href="/studio/new" prefetch={false}>Open studio</Link>
            <Link href="/demo" prefetch={false}>View offline sample</Link>
            <a href="https://github.com/ThunderKhan/aftercut">View on GitHub <span aria-hidden="true">↗</span></a>
          </nav>
        </div>
        <div className="ac16-footer-mark" aria-hidden="true">AFTERCUT<span>.</span></div>
        <p className="ac16-footer-license">Open source · MIT</p>
      </footer>
    </div>
  );
}
