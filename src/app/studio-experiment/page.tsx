import type { Metadata } from "next";
import { notFound } from "next/navigation";

export const metadata: Metadata = {
  title: "Studio experiment | Aftercut",
  robots: { index: false, follow: false },
};

type SearchParams = Record<string, string | string[] | undefined>;

export default async function StudioExperimentPage({ searchParams }: { searchParams: Promise<SearchParams> }) {
  if (process.env.NODE_ENV !== "development") notFound();
  const params = await searchParams;
  // Recheck after the rewrite: duplicate and additional parameters are not
  // a valid fixture entry, even when Next matched one of their values.
  if (params.experiment !== "1" || Object.keys(params).length !== 1) notFound();
  const { StudioExperiment } = await import("./studio-experiment");
  return <StudioExperiment />;
}
