import type { Metadata } from "next";

import { GuestProjectCreate } from "@/browser/guest-project-create";
import styles from "@/browser/guest-project-create.module.css";

import { StudioFrame } from "../studio-frame";

export const metadata: Metadata = {
  title: "New draft | Aftercut",
  description: "Start a new release draft in your browser.",
};

export default function StudioEntry() {
  return (
    <div className={styles.surface}>
      <StudioFrame
        compact
        surface="new"
        title="What are you making?"
        lead="A working title or a short description is enough to start."
        actionHref="/studio"
        actionLabel="Back to projects"
      >
        <GuestProjectCreate />
      </StudioFrame>
    </div>
  );
}
