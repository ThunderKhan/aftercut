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

const mediaPath = "/landing-tempo/media";
const study = (id: FilmId, name: string, category: string, description: string): Film => ({
  id,
  name,
  category,
  description,
  poster: `${mediaPath}/${id}.webp`,
  video: `${mediaPath}/${id}.mp4`,
  duration: 8,
  frames: [0, 1, 2, 3].map(ordinal => `${mediaPath}/${id}-${ordinal}.webp`),
});

// First-party editorial studies authored from the approved original stills.
export const films: readonly [Film, Film, Film, Film, Film] = [
  study("velocity", "After the Take", "Song", "A warm recording session winds down around a guitar and an empty stool."),
  study("wave", "House Lights", "Short film", "A slate rests among empty red cinema seats."),
  study("pulse", "On the Beat", "Music video", "A drum kit sits under cobalt and crimson lights on a music-video set."),
  study("peak", "West of Dawn", "Trailer", "A field camera faces a fog-covered coastline at first light."),
  study("form", "Release Desk", "Release handoff", "A film can and memory card sit on the sleeve that carries the finished work."),
];

export type MotionMedia = Pick<Film, "name" | "poster" | "video" | "duration">;
export const reel: MotionMedia = {
  name: "Release reel",
  poster: mediaPath + "/velocity-0.webp",
  video: mediaPath + "/reel.mp4",
  duration: 40,
};

export const wrapIndex = (i: number, n: number) => ((i % n) + n) % n;
export const offset = (i: number, current: number) => wrapIndex(i - current + 2, films.length) - 2;
export const beats = [{ label: "Opening", frame: 0 }, { label: "Build", frame: 55 }, { label: "Cut", frame: 98 }, { label: "Return", frame: 150 }] as const;

export function mediaFor(id: string): MotionMedia | undefined {
  if (id === "reel") return reel;
  const film = films.find(entry => entry.id === id);
  return film ? { name: film.name, poster: film.frames[0] ?? film.poster, video: film.video, duration: film.duration } : undefined;
}
