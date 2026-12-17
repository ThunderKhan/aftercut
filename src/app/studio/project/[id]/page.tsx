import type { Metadata } from "next";

import { GuestProjectView } from "@/browser/guest-project-view";
import { StudioFrame } from "../../studio-frame";

export const metadata: Metadata = { title: "Guest project | Aftercut", description: "Open a release draft stored on this device." };

export default async function StudioProjectPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return (
    <StudioFrame
      title="Release project."
      lead="Reopen a local draft and pick up where you left off."
      actionHref="/studio"
      actionLabel="All projects"
    >
      <GuestProjectView key={id} id={id} />
    </StudioFrame>
  );
}
