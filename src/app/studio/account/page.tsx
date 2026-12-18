import type { Metadata } from "next";

import { accountProjectId } from "@/services/account-projects";

import { StudioFrame } from "../studio-frame";
import { AccountWorkspace } from "./account-workspace";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Account projects | Aftercut",
  description: "Open and edit drafts saved to your Aftercut account.",
  robots: { index: false, follow: false },
};

export default async function AccountProjectsPage({
  searchParams,
}: {
  searchParams: Promise<{ project?: string | string[] }>;
}) {
  const parsed = accountProjectId.safeParse((await searchParams).project);
  const initialProject = parsed.success ? parsed.data : null;
  return (
    <StudioFrame
      compact
      surface="account"
      title="Account projects"
      lead="Save draft details to your signed-in account. Guest drafts and generated kits stay separate."
      actionHref="/studio/projects"
      actionLabel="Browser projects"
    >
      <AccountWorkspace key={initialProject ?? "all"} initialProject={initialProject} />
    </StudioFrame>
  );
}
