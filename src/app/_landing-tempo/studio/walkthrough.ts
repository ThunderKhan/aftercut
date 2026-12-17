export const stages = ["Brief", "Titles", "Edit", "Review"] as const;
export type Stage = (typeof stages)[number];
const brief = "Blue Hour, a short film about a woman who lets the last ferry leave without her.";
export const titles = [
  "Blue Hour | A Short Film",
  "The Last Ferry Home — Blue Hour",
  "Why Did She Stay on the Pier?",
  "Blue Hour | A Waterfront Drama",
  "Blue Hour",
] as const;

export const example = {
  stage: "Brief" as Stage,
  reference: false,
  topic: brief,
  format: "Short film",
  model: "GPT-OSS",
  title: titles[0] as string,
  description: "The last ferry pulls away. On the pier, a woman has a ticket in her pocket and a decision she can’t take back.",
  hashtag: "#BlueHour",
  tags: "Blue Hour, short film, waterfront drama",
};

export type Preview = typeof example;
type Cue = {
  spot: "pickup" | "drop" | "topic" | "next" | "choice" | "title";
  delay: number;
  click?: boolean;
  patch?: Partial<Preview>;
};

function type(text: string, field: "topic" | "title", prefix = ""): Cue[] {
  return Array.from(text, (letter, index) => ({
    spot: field,
    delay: letter === " " ? 80 : 42,
    patch: { [field]: prefix + text.slice(0, index + 1) },
  }));
}

// Each cue describes the same fields visitors can edit. Never execute a DOM
// click, move user focus, access storage or send the brief to a provider.
export const cues: readonly Cue[] = [
  { spot: "pickup", delay: 650 },
  { spot: "drop", delay: 760 },
  { spot: "drop", delay: 450, click: true, patch: { reference: true } },
  { spot: "topic", delay: 560 },
  { spot: "topic", delay: 220, click: true },
  ...type(brief, "topic"),
  { spot: "next", delay: 850 },
  { spot: "next", delay: 240, click: true },
  { spot: "choice", delay: 1450, patch: { stage: "Titles" } },
  { spot: "choice", delay: 700, click: true, patch: { title: titles[1] } },
  { spot: "next", delay: 640 },
  { spot: "next", delay: 240, click: true },
  { spot: "title", delay: 980, patch: { stage: "Edit" } },
  { spot: "title", delay: 240, click: true },
  ...type(" (Short Film)", "title", titles[1]),
  { spot: "next", delay: 1250 },
  { spot: "next", delay: 240, click: true },
  { spot: "next", delay: 0, patch: { stage: "Review" } },
];

export type Board = { copy: Preview; cue: number | null; dirty: boolean };
export const initialBoard: Board = { copy: example, cue: null, dirty: false };

export function advance(board: Board): Board {
  if (board.cue === null || board.dirty) return board;
  const next = board.cue + 1;
  return {
    copy: { ...board.copy, ...cues[next]?.patch },
    cue: next === cues.length - 1 ? null : next,
    dirty: false,
  };
}

export function takeOver(board: Board, edits?: Partial<Preview>): Board {
  if (!edits && board.cue === null) return board;
  return {
    copy: { ...board.copy, ...edits },
    cue: null,
    dirty: board.dirty || Boolean(edits && !edits.stage),
  };
}
