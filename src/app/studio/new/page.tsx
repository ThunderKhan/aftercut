import type { Metadata } from "next";

import { GuestProjectCreate } from "@/browser/guest-project-create";
import styles from "@/browser/guest-project-create.module.css";
import { StudioRecentDrafts } from "@/browser/studio-recent-drafts";

import { StudioFrame } from "../studio-frame";

export const metadata: Metadata = {
  title: "New release | Aftercut",
  description: "Start a new release draft in your browser.",
};

export default function StudioEntry() {
  return (
    <div className={styles.surface}>
      <StudioFrame
        compact
        surface="new"
        recentDrafts={<StudioRecentDrafts />}
        beforeIntro={
          <ol className={styles.steps} aria-label="Release progress" role="list">
            <li aria-current="step"><span aria-hidden="true">01</span>Brief</li>
            <li><span aria-hidden="true">02</span>Titles &amp; copy</li>
            <li><span aria-hidden="true">03</span>Review &amp; export</li>
          </ol>
        }
        introEyebrow="New release"
        toolbarStatus="Not yet saved"
        title="What are you making?"
        lead="A few lines about your song or film are enough to get started."
        actionHref="/studio"
        actionLabel="Back to projects"
      >
        <GuestProjectCreate />
      </StudioFrame>
    </div>
  );
}
