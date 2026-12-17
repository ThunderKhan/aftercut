import Link from "next/link";
import "./landing-release-kit.css";

export function ReleaseKit() {
  return (
    <section id="release-kit" className="landing-kit" aria-labelledby="landing-kit-title" tabIndex={-1}>
      <div className="wrap kit-layout">
        <div>
          <h2 id="landing-kit-title">What’s in your export?</h2>
          <p>Approve your release copy in Studio, then copy it or download it as TXT, Markdown or JSON.</p>
          <p>The export leaves out unused title options and private source material.</p>
          <Link href="/docs#exports" prefetch={false}>Read the export guide</Link>
        </div>
        <figure className="kit-sheet">
          <figcaption>Fictional release kit</figcaption>
          <dl>
            <div><dt>Selected title</dt><dd>After the Take | Live Acoustic Session</dd></div>
            <div><dt>Description</dt><dd>One guitar, one microphone and the last song of the night. Listen to the live acoustic version of After the Take.</dd></div>
            <div><dt>Hashtags</dt><dd>#AfterTheTake #AcousticSession</dd></div>
            <div><dt>YouTube tags</dt><dd>After the Take, live session, acoustic guitar</dd></div>
          </dl>
        </figure>
      </div>
    </section>
  );
}
