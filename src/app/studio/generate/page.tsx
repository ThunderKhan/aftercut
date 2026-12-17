import type { Metadata } from "next";

import { InferenceIdentity } from "@/components/inference-identity/InferenceIdentity";
import { getPreviewAuth } from "@/server/auth/config";
import { getByokProfile } from "@/server/byok/profile";
import { byokModel, byokProvider } from "@/services/generation/byok-quick";

import { StudioFrame } from "../studio-frame";
import { AccountQuickForm } from "./account-quick-form";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Account generation | Aftercut",
  description: "Prepare a release and connect a configured provider for a real Quick kit.",
  robots: { index: false, follow: false },
};

export default async function AccountGenerationPage() {
  const mayCheckAccess = Boolean(getPreviewAuth() && await getByokProfile());
  return (
    <StudioFrame compact title="Account generation"
      lead="Prepare a release draft, then use your own provider key for a real Quick kit."
      actionHref="/studio" actionLabel="Guest Studio">
      <AccountQuickForm mayCheckAccess={mayCheckAccess} identity={
        <InferenceIdentity hostId={byokProvider} rawModelId={byokModel} theme="light" />
      } />
    </StudioFrame>
  );
}
