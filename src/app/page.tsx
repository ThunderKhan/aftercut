import type { Metadata } from "next";
import { getStudioGoogleAuth } from "@/server/auth/config";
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
  title: "Aftercut",
  description: "Write, review and export a film or music release kit: title, description, hashtags and YouTube tags.",
};

export default function Home() {
  const enrollment = getStudioGoogleAuth();
  return (
    <MotionProvider>
      <a className="skip" href="#content">Skip to content</a>
      <Nav publicSignup={enrollment !== null && "publicGoogle" in enrollment} />
      <div id="content" tabIndex={-1}>
        <main aria-label="Aftercut Studio">
          <Hero />
          <section className="wrap block-gap" id="guest-preview" tabIndex={-1} aria-labelledby="preview-title">
            <h2 id="preview-title" className="display">Shape the release.</h2>
            <StudioBoard />
          </section>
          <ReleaseKit />
          <FAQ />
        </main>
      </div>
      <Footer />
    </MotionProvider>
  );
}
