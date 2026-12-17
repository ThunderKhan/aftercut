import type { Metadata } from "next";

import { GuestProjectView } from "@/browser/guest-project-view";

export const metadata: Metadata = { title: "Guest project | Aftercut", description: "Open a release draft stored on this device." };

export default async function StudioProjectPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <GuestProjectView key={id} id={id} />;
}
