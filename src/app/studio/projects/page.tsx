import type { Metadata } from "next";

import { GuestProjectList } from "@/browser/guest-project-list";
import { StudioRecentDrafts } from "@/browser/studio-recent-drafts";
import { StudioFrame } from "../studio-frame";

export const metadata: Metadata = { title: "Projects | Aftercut", description: "Open your guest release drafts." };

export default function StudioProjectsPage() {
  return (
    <StudioFrame surface="projects" title="Releases" recentDrafts={<StudioRecentDrafts />}>
      <GuestProjectList />
    </StudioFrame>
  );
}
