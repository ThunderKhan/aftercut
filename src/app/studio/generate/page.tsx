import type { Metadata } from "next";

import { getPreviewAuth } from "@/server/auth/config";
import { getByokProfile } from "@/server/byok/profile";

import { AccountQuickForm } from "./account-quick-form";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Account generation | Aftercut",
  description: "Prepare a release and connect a configured provider for a real Quick kit.",
  robots: { index: false, follow: false },
};

export default async function AccountGenerationPage() {
  const mayCheckAccess = Boolean(getPreviewAuth() && await getByokProfile());
  return <AccountQuickForm mayCheckAccess={mayCheckAccess} />;
}
