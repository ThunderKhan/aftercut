import type { Metadata } from "next";

import { GuestProjectList } from "@/browser/guest-project-list";
import { AccountGenerationEntry } from "./account-generation-entry";
import { StudioFrame } from "./studio-frame";

export const metadata: Metadata = { title: "Projects | Aftercut", description: "Open your guest release drafts." };

export default function StudioPage() {
  return (
    <StudioFrame
      title="The release desk."
      lead="Guest drafts stay in this browser. Build an editable sample without sending anything to a provider."
      actionHref="/studio/new"
      actionLabel="New project"
    >
      <AccountGenerationEntry />
      <GuestProjectList />
    </StudioFrame>
  );
}
