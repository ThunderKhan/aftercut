import type { Metadata } from "next";

import { GuestDraftCopy } from "@/browser/guest-draft-copy";

export const metadata: Metadata = {
  title: "Copy a guest draft | Aftercut",
  description: "Review which draft details can be copied to your signed-in account.",
  referrer: "no-referrer",
  robots: { index: false, follow: false },
};

export default async function StudioGuestCopyPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <GuestDraftCopy key={id} id={id} />;
}
