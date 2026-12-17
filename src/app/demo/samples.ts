type DemoStrategy = {
  strategy: string;
  title: string;
  why: string;
};

type DemoSample = {
  id: "film" | "music";
  number: "01" | "02";
  name: string;
  medium: string;
  topic: string;
  image: { src: `/demo/${string}.svg`; alt: string };
  selectedTitle: string;
  descriptions: readonly string[];
  hashtags: readonly string[];
  tags: readonly string[];
  strategies: readonly DemoStrategy[];
};

// Curated fictional fixtures, never live output or a user's project.
export const demoSamples = {
  film: {
    id: "film",
    number: "01",
    name: "Night Ferry",
    medium: "Narrative short",
    topic: "On the last crossing, a courier discovers a letter addressed to herself.",
    image: {
      src: "/demo/night-ferry.svg",
      alt: "A small ivory ferry crosses dark water beneath a low orange sun.",
    },
    selectedTitle: "Night Ferry | An atmospheric short film",
    descriptions: [
      "A courier boards the final ferry with one delivery left. Halfway across, she recognizes the name on the envelope: her own.",
      "Night Ferry is an imagined narrative short about a small decision with nowhere to go but forward.",
    ],
    hashtags: ["#NightFerry", "#ShortFilm", "#CoastalStories"],
    tags: ["short film", "coastal drama", "night crossing", "atmospheric cinema"],
    strategies: [
      { strategy: "Cinematic", title: "Night Ferry | An atmospheric short film", why: "Leads with the title and names the film format." },
      { strategy: "Emotional", title: "The letter she wasn't ready to read | Night Ferry", why: "Centers the courier's dilemma without revealing her choice." },
      { strategy: "Curiosity", title: "Who wrote to a passenger on the last ferry?", why: "Turns the setup into a question rather than spoiling the answer." },
      { strategy: "Discovery", title: "Night Ferry — a coastal mystery short film", why: "Brings genre and format into the first line." },
      { strategy: "Minimalist", title: "Night Ferry", why: "Uses only the project name when the artwork supplies the mood." },
    ],
  },
  music: {
    id: "music",
    number: "02",
    name: "Low Signal",
    medium: "Instrumental EP",
    topic: "A five-track imaginary EP built from tape hiss, slow synth lines, and late-night radio textures.",
    image: {
      src: "/demo/low-signal.svg",
      alt: "Olive and pearl concentric grooves surround a small coral circle with a horizontal signal trace.",
    },
    selectedTitle: "Low Signal | An ambient electronic EP",
    descriptions: [
      "Five instrumentals drift between tape hiss, soft synths, and the pulse of a radio left on after midnight.",
      "Low Signal is an imagined EP for the hours when the room gets quiet enough to hear the texture between notes.",
    ],
    hashtags: ["#LowSignal", "#AmbientElectronic", "#InstrumentalEP"],
    tags: ["ambient electronic", "instrumental EP", "tape hiss", "late night listening"],
    strategies: [
      { strategy: "Cinematic", title: "Low Signal | An ambient electronic EP", why: "Pairs a concise title with a genre and format." },
      { strategy: "Emotional", title: "Music for when the room goes quiet | Low Signal", why: "Gives the record a concrete listening moment." },
      { strategy: "Curiosity", title: "What does the space between stations sound like?", why: "Uses an audible image from the brief, not a performance claim." },
      { strategy: "Discovery", title: "Low Signal — five ambient electronic instrumentals", why: "Surfaces the documented track count and sound." },
      { strategy: "Minimalist", title: "Low Signal", why: "Leaves atmosphere to the artwork and the music." },
    ],
  },
} as const satisfies Record<DemoSample["id"], DemoSample>;

export type DemoKit = (typeof demoSamples)[keyof typeof demoSamples];
