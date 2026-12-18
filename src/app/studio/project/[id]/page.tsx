import type { Metadata } from "next";

import { GuestProjectView } from "@/browser/guest-project-view";

export const metadata: Metadata = { title: "Guest project | Aftercut", description: "Open a release draft stored on this device." };

export default async function StudioProjectPage({ params, searchParams }: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ view?: string | string[] }>;
}) {
  const { id } = await params;
  const { view } = await searchParams;
  const stage = view === "brief" || view === "review" ? view : "copy";
  return <GuestProjectView key={id + stage} id={id} initialStage={stage} />;
}
