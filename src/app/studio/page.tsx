import type { Metadata } from "next";

import { GuestProjectCreate } from "@/browser/guest-project-create";
import { getPreviewAuth } from "@/server/auth/config";
import { getByokProfile } from "@/server/byok/profile";
import { ordinaryByokConfigured } from "@/server/credentials/studio-byok-runtime";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "New release | Aftercut",
  description: "Start a new release draft in your browser.",
};

export default async function StudioEntry() {
  const mayCheckAccess = Boolean(getPreviewAuth() && await getByokProfile());
  const ordinaryByok = ordinaryByokConfigured();
  return <GuestProjectCreate mayCheckAccess={ordinaryByok || mayCheckAccess} ordinaryByok={ordinaryByok} />;
}
