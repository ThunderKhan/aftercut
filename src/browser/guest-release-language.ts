import type { GuestProject } from "@/services/guest-project";

type Format = NonNullable<GuestProject["type"]>;

const language: Record<Format | "unspecified", { example: string; desk: string; angle: string }> = {
  song: {
    example: "Paper Satellites",
    desk: "Song release",
    angle: "Find a title angle for listeners and a first line to introduce the track.",
  },
  film: {
    example: "Night Ferry",
    desk: "Film release",
    angle: "Find a title angle and introduce the film without giving the story away.",
  },
  "music-video": {
    example: "Blue Hours",
    desk: "Music video release",
    angle: "Introduce the track and the video in the same release.",
  },
  trailer: {
    example: "The Last Crossing",
    desk: "Trailer release",
    angle: "Give viewers a reason to watch the trailer without revealing the ending.",
  },
  unspecified: {
    example: "A release you’re working on",
    desk: "New release",
    angle: "Find a clear title angle and a first line that introduces the project.",
  },
};

export function releaseLanguage(format: GuestProject["type"]) {
  return language[format ?? "unspecified"];
}
