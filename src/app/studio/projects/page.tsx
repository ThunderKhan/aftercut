import type { Metadata } from "next";

import { GuestProjectList } from "@/browser/guest-project-list";
import { AccountGenerationEntry } from "../account-generation-entry";
import { StudioFrame } from "../studio-frame";

export const metadata: Metadata = { title: "Projects | Aftercut", description: "Open your guest release drafts." };

export default function StudioProjectsPage() {
  return (
    <StudioFrame
      surface="projects"
      title="Releases"
      lead="Browser projects"
      actionHref="/studio"
      actionLabel="New draft"
    >
      <GuestProjectList />
      <AccountGenerationEntry />
    </StudioFrame>
  );
}
