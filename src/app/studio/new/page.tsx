import type { Metadata } from "next";

import { GuestProjectCreate } from "@/browser/guest-project-create";

import { StudioFrame } from "../studio-frame";

export const metadata: Metadata = {
  title: "New draft | Aftercut",
  description: "Start a new release draft in your browser.",
};

export default function StudioEntry() {
  return (
    <StudioFrame
      compact
      surface="new"
      title="New browser draft"
      lead="Start with a working title. You can shape the release copy after saving the draft."
      actionHref="/studio"
      actionLabel="Back to projects"
    >
      <GuestProjectCreate />
    </StudioFrame>
  );
}
