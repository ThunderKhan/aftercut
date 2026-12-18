import type { Metadata } from "next";

import { GuestProjectCreate } from "@/browser/guest-project-create";

export const metadata: Metadata = {
  title: "New release | Aftercut",
  description: "Start a new release draft in your browser.",
};

export default function StudioEntry() {
  return <GuestProjectCreate />;
}
