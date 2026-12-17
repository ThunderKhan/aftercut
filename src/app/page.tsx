import type { Metadata } from "next";
import Link from "next/link";
import { ArrowUpRight } from "./_landing-tempo/icons";
import { MotionProvider } from "./_landing-tempo/MotionProvider";
import { Nav } from "./_landing-tempo/Nav";
import { Footer } from "./_landing-tempo/Footer";
import { Hero } from "./_landing-tempo/Hero";
import { StudioBoard } from "./_landing-tempo/StudioBoard";
import { Storyboard } from "./_landing-tempo/Storyboard";
import { Gallery } from "./_landing-tempo/Gallery";
import "./_landing-tempo/tempo-globals.css";
import "./_landing-tempo/home.css";

export const metadata: Metadata = {
  title: "Aftercut Studio",
  description: "Write, review and export a film or music release kit: title, description, hashtags and YouTube tags.",
  icons: { icon: [{ url: "/landing-tempo/aftercut-icon.svg", sizes: "any", type: "image/svg+xml" }] },
};

export default function Home() {
  return (
    <MotionProvider>
      <a className="skip" href="#content">Skip to content</a>
      <Nav />
      <div id="content" tabIndex={-1}>
        <main aria-label="Aftercut Studio">
          <Hero />
          <section className="wrap block-gap" id="canvas" tabIndex={-1}>
            <div className="section-intro">
              <div id="guest-preview" tabIndex={-1}>
                <div className="eyebrow">01 / Guest Studio preview</div>
                <h2 className="display">Shape the <em>release.</em></h2>
              </div>
              <p className="lead">Walk through a fictional release brief, title choices, editing and review. The prepared preview makes no AI call and won’t save a draft.</p>
            </div>
            <StudioBoard />
          </section>
          <Storyboard />
          <section className="wrap block-gap" id="release-studies" tabIndex={-1}>
            <div className="section-intro">
              <div>
                <div className="eyebrow">03 / Release studies</div>
                <h2 className="display">See the <em>handoff.</em></h2>
              </div>
              <Link href="#storyboard" className="btn light">Review the workflow <ArrowUpRight size={17} /></Link>
            </div>
            <Gallery limit={3} />
          </section>
          <section className="wrap centered block-gap">
            <h2 className="display">Make it <em>yours.</em></h2>
            <div className="actions">
              <Link href="/studio/new" className="btn blue">Open Studio <ArrowUpRight size={18} /></Link>
            </div>
          </section>
        </main>
      </div>
      <Footer />
    </MotionProvider>
  );
}
