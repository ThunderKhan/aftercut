import Link from "next/link";

import "./landing-release-kit.css";

export function ReleaseKit() {
  return (
    <section className="wrap landing-kit" aria-labelledby="landing-kit-title">
      <div>
        <h2 id="landing-kit-title">What you take with you</h2>
        <p>Approve the copy you want to share. Aftercut keeps the release kit separate from your private draft notes.</p>
      </div>
      <div>
        <dl className="landing-kit-fields">
          <div><dt>Title</dt><dd>The one title you select for the release.</dd></div>
          <div><dt>Description</dt><dd>The public description you reviewed and approved.</dd></div>
          <div><dt>Hashtags and tags</dt><dd>Optional hashtags and YouTube tags, kept in separate lists.</dd></div>
        </dl>
        <Link href="/docs#exports" prefetch={false}>See what copying and exporting includes</Link>
      </div>
    </section>
  );
}
