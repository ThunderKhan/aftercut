import type { Metadata } from "next";

import { GuestProjectList } from "@/browser/guest-project-list";
import { StudioFrame } from "./studio-frame";

export const metadata: Metadata = { title: "Projects | Aftercut", description: "Open your guest release drafts." };

export default function StudioPage() {
  return (
    <StudioFrame
      surface="projects"
      title="Releases"
      lead="Browser projects"
      actionHref="/studio/new"
      actionLabel="New draft"
    >
      <GuestProjectList />
    </StudioFrame>
  );
}
