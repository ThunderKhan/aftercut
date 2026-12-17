import Link from "next/link";
import "./landing-release-kit.css";

export function ReleaseKit() {
  return (
    <section id="release-kit" className="landing-kit" aria-labelledby="landing-kit-title" tabIndex={-1}>
      <div className="wrap kit-layout">
        <div>
          <h2 id="landing-kit-title">What’s in your export?</h2>
          <p>Pick one title, edit the description and approve the current version in Studio. Copy the words or download a TXT, Markdown or JSON file.</p>
          <p>Private notes, reference files and unused titles stay out of the export.</p>
          <Link href="/docs#exports" prefetch={false}>Read the export guide</Link>
        </div>
        <figure className="kit-sheet">
          <figcaption>Example release kit</figcaption>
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
