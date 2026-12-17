// Five inherited spatial slots. These IDs are not names or media from Tempo.
export type FilmId = "velocity" | "wave" | "pulse" | "peak" | "form";
export type Film = Readonly<{
  id: FilmId;
  name: string;
  category: string;
  description: string;
  poster: string | null;
  video: string | null;
  duration: number;
  frames: readonly (string | null)[];
}>;

const noFrames = [null, null, null, null] as const;

// Only the two previously generated Aftercut stills match these two subjects.
// Video and numbered frames stay unavailable until the corresponding local
// study is actually produced; a still never stands in for a moving clip.
export const films: readonly [Film, Film, Film, Film, Film] = [
  { id: "velocity", name: "After the Take", category: "Song", description: "A warmly lit acoustic set at the end of a session.", poster: "/landing/after-the-take.webp", video: null, duration: 8, frames: noFrames },
  { id: "wave", name: "House Lights", category: "Short film", description: "An editorial direction for a small cinema release.", poster: null, video: null, duration: 8, frames: noFrames },
  { id: "pulse", name: "On the Beat", category: "Music video", description: "An editorial direction centered on a drum-kit set.", poster: null, video: null, duration: 8, frames: noFrames },
  { id: "peak", name: "West of Dawn", category: "Trailer", description: "A coastal documentary direction for a trailer.", poster: null, video: null, duration: 8, frames: noFrames },
  { id: "form", name: "Release Desk", category: "Release handoff", description: "A card and paper sleeve on a working edit desk.", poster: "/landing/release-handoff.webp", video: null, duration: 8, frames: noFrames },
];

export type MotionMedia = Pick<Film, "name" | "poster" | "video" | "duration">;
export const reel: MotionMedia = { name: "Release reel", poster: null, video: null, duration: 40 };

export const wrapIndex = (i: number, n: number) => ((i % n) + n) % n;
export const offset = (i: number, current: number) => wrapIndex(i - current + 2, films.length) - 2;
export const beats = [{ label: "Opening", frame: 0 }, { label: "Build", frame: 55 }, { label: "Cut", frame: 98 }, { label: "Return", frame: 150 }] as const;

export function mediaFor(id: string): MotionMedia | undefined {
  return id === "reel" ? reel : films.find(film => film.id === id);
}
