import type { Metadata } from "next";
import { MotionProvider } from "./_landing-tempo/MotionProvider";
import { Nav } from "./_landing-tempo/Nav";
import { Footer } from "./_landing-tempo/Footer";
import { Hero } from "./_landing-tempo/Hero";
import { StudioBoard } from "./_landing-tempo/StudioBoard";
import { FAQ } from "./_landing-tempo/FAQ";
import { ReleaseKit } from "./_landing-tempo/ReleaseKit";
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
                <h2 className="display">Shape the <em>release.</em></h2>
              </div>
            </div>
            <StudioBoard referenceArt={{ src: "/landing/proof/paper-edit.webp", alt: "Three contact prints of a city at dusk on an editor’s worktable" }} />
          </section>
          <ReleaseKit />
          <FAQ />
        </main>
      </div>
      <Footer />
    </MotionProvider>
  );
}
