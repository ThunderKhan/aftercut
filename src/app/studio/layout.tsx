import type { ReactNode } from "react";

import { StudioAppearanceScope } from "@/browser/studio-appearance";

import "./studio-palette.css";
import "./new/studio-entry.css";
import "./guest-studio.css";
import "./guest-context.css";
import "./private-text.css";
import "./evidence-lens.css";

export default function StudioLayout({ children }: { children: ReactNode }) {
  return <StudioAppearanceScope palette="studio">{children}</StudioAppearanceScope>;
}
