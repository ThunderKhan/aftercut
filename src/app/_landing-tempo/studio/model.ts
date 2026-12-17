import { films } from "../films";

export const references = [
  { id: "velocity", label: "Full bleed", color: "#fe5724" },
  { id: "form", label: "Soft light", color: "#ffb8dd" },
  { id: "wave", label: "Bold type", color: "#d8ff39" },
  { id: "peak", label: "Warm tone", color: "#ffb23f" },
  { id: "pulse", label: "High contrast", color: "#ff8533" },
];

// This one prepared fictional release only demonstrates the steps.
// Text edits in the preview never feed an inference or persistence path.
const briefText = "Blue Hour. A short film about the last light in a quiet city.";
const titles = ["Blue Hour", "Blue Hour / Film", "Last Light"];
const description = "A short film about the last light.";
export const directions = ["Lead with the name", "Lead with the format", "Lead with the story"];

export function referenceArtwork(index: number) {
  return films.find((film) => film.id === references[index]?.id)?.poster ?? null;
}

export type LayerId = "title" | "caption" | "emblem" | "photo" | "base";
export type Layer = {
  id: LayerId;
  label: string;
  x: number;
  y: number;
  size: number;
  visible: boolean;
  color: string;
  text?: string;
  font?: "Sans" | "Serif" | "Mono";
};
export type Stage = "brief" | "running" | "drafts" | "editor" | "preview";
export type Session = {
  stage: Stage;
  tour: boolean;
  playing: boolean;
  elapsed: number;
  reference: number;
  brief: string;
  draft: number;
  scenes: Layer[][];
  active: LayerId;
};
export const durations = {
  brief: 3400,
  running: 3700,
  drafts: 3000,
  editor: 4800,
  preview: 5000,
};
export const clamp = (n: number, min = 0, max = 1) =>
  Math.min(max, Math.max(min, n));
export const ease = (n: number) => 1 - (1 - clamp(n)) ** 3;
export const progress = (ms: number, index: number) =>
  clamp((ms - index * 425) / (2150 + index * 350));

export function createScenes(reference: number) {
  const ref = references[reference];
  return directions.map((_, i): Layer[] => {
    const ink = i === 1 ? "#111111" : "#ffffff";
    const base = { visible: true, color: ink, size: 100, x: 50, y: 50 };
    return [
      {
        ...base,
        id: "base",
        label: "Background",
        color: i === 1 ? ref.color : "#111111",
      },
      {
        ...base,
        id: "photo",
        label: "Image",
        x: [50, 72, 50][i],
        size: [100, 50, 100][i],
      },
      {
        ...base,
        id: "emblem",
        label: "Symbol",
        x: [12, 12, 81][i],
        y: [19, 19, 31][i],
        size: [100, 100, 210][i],
        color: i === 2 ? ref.color : ink,
      },
      {
        ...base,
        id: "caption",
        label: "Description",
        text: description,
        x: [23, 23, 23][i],
        y: 87,
        font: "Mono",
      },
      {
        ...base,
        id: "title",
        label: "Release title",
        text: titles[i],
        x: [50, 34, 45][i],
        y: [50, 52, 59][i],
        font: i === 1 ? "Serif" : "Sans",
        size: [100, 72, 95][i],
      },
    ];
  });
}

export function startSession(tour: boolean): Session {
  return {
    tour,
    reference: 0,
    brief: briefText,
    stage: "brief",
    playing: tour,
    elapsed: 0,
    draft: 0,
    active: "title",
    scenes: [],
  };
}

export function enter(session: Session, stage: Stage): Session {
  const next = {
    ...session,
    stage,
    elapsed: 0,
    playing: session.tour || stage === "running" || stage === "preview",
  };
  if (stage === "running") {
    next.active = "title";
    next.draft = 0;
    next.scenes = createScenes(session.reference);
  }
  return next;
}

export function changeLayer(session: Session, patch: Partial<Layer>): Session {
  return {
    ...session,
    scenes: session.scenes.map((scene, i) =>
      i !== session.draft
        ? scene
        : scene.map((layer) =>
            layer.id === session.active ? { ...layer, ...patch } : layer,
          ),
    ),
  };
}

export function reorder(session: Session, step: 1 | -1): Session {
  const scenes = [...session.scenes];
  const scene = [...scenes[session.draft]];
  const index = scene.findIndex((l) => l.id === session.active);
  const target = index + step;
  // Keep the color plane behind the art.
  if (index === 0 || target < 1 || target >= scene.length) return session;
  [scene[target], scene[index]] = [scene[index], scene[target]];
  scenes[session.draft] = scene;
  return { ...session, scenes };
}

const nextStage: Record<Stage, Stage> = {
  brief: "running",
  running: "drafts",
  drafts: "editor",
  editor: "preview",
  preview: "brief",
};

// A single elapsed-time input drives all deadlines. Carry overshoot into the next
// stage, so dropped frames don't accumulate errors between the three jobs.
export function tick(session: Session, ms: number): Session {
  if (!session.playing) return session;
  let next = { ...session, elapsed: session.elapsed + ms };
  while (next.elapsed >= durations[next.stage]) {
    const extra = next.elapsed - durations[next.stage];
    if (next.stage === "preview" && !next.tour) {
      return { ...next, elapsed: durations.preview, playing: false };
    }
    next = enter(tourFrame(next), nextStage[next.stage]);
    if (!next.playing) return next;
    next.elapsed = extra;
  }
  return tourFrame(next);
}

function tourFrame(session: Session): Session {
  let next = session;
  if (!next.tour) return next;
  if (next.stage === "drafts" && next.elapsed >= 1400)
    next = { ...next, draft: 1 };
  if (next.stage === "editor") {
    const t = next.elapsed;
    const drift = ease((t - 550) / 850);
    next = changeLayer(
      { ...next, active: "title" },
      {
        x: 34 + drift * 8,
        y: 52 + 8 * drift,
        size: Math.round(72 + 20 * drift),
        color: t < 2000 ? "#111111" : "#ffffff",
        font: t < 2800 ? "Serif" : "Sans",
      },
    );
    if (t > 3400) {
      next = changeLayer(
        { ...next, active: "emblem" },
        { size: Math.round(100 + ease((t - 3400) / 700) * 40) },
      );
    }
  }
  return next;
}
