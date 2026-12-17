import type { Metadata } from "next";
import Link from "next/link";

import { GuestProjectCreate } from "@/browser/guest-project-create";
import { AccountGenerationEntry } from "../account-generation-entry";
import { StudioGuideLink } from "../studio-frame";

export const metadata: Metadata = {
  title: "New project | Aftercut",
  description: "Create a guest release draft in your browser.",
};

export default function StudioEntry() {
  return (
    <div className="studio-entry guest-first-use">
      <a className="studio-skip" href="#studio-main">Skip to content</a>

      <header className="studio-header">
        <Link className="studio-wordmark" href="/" aria-label="Aftercut home">
          AFTERCUT<span aria-hidden="true">.</span>
        </Link>
        <a className="guest-quiet" href="#release-topic">
          Enter a topic
          <svg aria-hidden="true" width="16" height="16" viewBox="0 0 16 16">
            <path d="M8 3v9m-4-4 4 4 4-4" fill="none" stroke="currentColor" strokeWidth="1.5" />
          </svg>
        </a>
      </header>

      <main className="studio-main" id="studio-main" tabIndex={-1} aria-labelledby="studio-title">
        <div className="studio-intro">
          <h1 className="studio-title" id="studio-title">Start with<br className="studio-title-break" /> the story.</h1>
          <p className="studio-lead">Create a guest draft and build a template kit you can edit in this browser.</p>
        </div>
        <GuestProjectCreate />
        <AccountGenerationEntry />
        <p className="mt-4"><StudioGuideLink>Read the Studio guide</StudioGuideLink></p>
      </main>
    </div>
  );
}
