import type { Metadata } from "next";
import Link from "next/link";
import { MotionProvider } from "./_tempo/MotionProvider";
import { Logo, Navigation } from "./_tempo/Nav";
import { Hero } from "./_tempo/Hero";
import { ReleaseTour } from "./_tempo/ReleaseTour";
import { Storyboard } from "./_tempo/Storyboard";
import { Gallery } from "./_tempo/Gallery";
import { ArrowUpRight } from "./_tempo/icons";
import "./_tempo/landing.css";

export const metadata: Metadata = {
  title: "Aftercut Studio",
  description: "Draft titles, a description and tags in Guest Studio, or explore fictional offline examples. Guest templates make no AI requests.",
};

const groups = [
  { name: "Studio", links: [["Open Studio", "/studio"], ["Start a release", "/studio/new"], ["Offline sample", "/demo"], ["Release walkthrough", "#canvas"], ["Film studies", "#storyboard"]] },
  { name: "Explore", links: [["Release brief", "#canvas"], ["Title choices", "#canvas"], ["Edit and approve", "#canvas"], ["Sample reel", "#sample-reel"], ["Sample collection", "#samples"]] },
  { name: "About", links: [["About Aftercut", "#about"], ["Read the source", "https://github.com/ThunderKhan/aftercut"], ["Back to top", "#content"]] },
] as const;

export default function Home() {
  return (
    <MotionProvider>
      <a className="skip" href="#content">Skip to content</a>
      <Navigation />
      <div id="content" tabIndex={-1}>
        <main>
          <Hero />
          <section className="wrap block-gap" id="canvas">
            <div className="section-intro">
              <div><div className="eyebrow">01 / Guest walkthrough</div><h2 className="display">Give your cut a <em>release.</em></h2></div>
              <p className="lead">Try a fictional guest release: choose a title, edit the copy and approve it. The walkthrough uses prepared copy and won’t create a project.</p>
            </div>
            <ReleaseTour />
          </section>
          <Storyboard />
          <section className="wrap block-gap" id="samples">
            <div className="section-intro">
              <div><div className="eyebrow">03 / Guest demo</div><h2 className="display">See a <em>sample.</em></h2></div>
              <Link href="/demo" className="btn light">Explore the offline sample <ArrowUpRight size={17} /></Link>
            </div>
            <Gallery limit={3} />
          </section>
          <section className="wrap centered block-gap">
            <h2 className="display">Ready for your <em>cut?</em></h2>
            <div className="actions"><Link href="/studio/new" className="btn blue">Open Studio <ArrowUpRight size={18} /></Link></div>
          </section>
        </main>
      </div>
      <footer className="wrap" id="about">
        <div><Logo /><p>A release desk for filmmakers and musicians.<br />The walkthrough and offline kits use fictional examples.</p></div>
        {groups.map((group) => <nav key={group.name} aria-label={group.name}>{group.links.map(([label, href]) => <Link href={href} key={label}>{label}</Link>)}</nav>)}
      </footer>
    </MotionProvider>
  );
}
