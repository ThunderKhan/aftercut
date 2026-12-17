import { films } from "../films";

export const references = [
  { id: "velocity", label: "Full bleed", color: "#fe5724" },
  { id: "form", label: "Soft light", color: "#ffb8dd" },
  { id: "wave", label: "Bold type", color: "#d8ff39" },
  { id: "peak", label: "Warm tone", color: "#ffb23f" },
  { id: "pulse", label: "High contrast", color: "#ff8533" },
] as const;

// This one prepared fictional release only demonstrates the steps.
// Text edits in the preview never feed an inference or persistence path.
const briefText = "Blue Hour. A short film about the last light in a quiet city.";
const description = "A short film about the last light.";
const options = [
  {
    direction: "Lead with the name", title: "Blue Hour", photoX: 50, photoSize: 100,
    symbolX: 12, symbolY: 19, symbolSize: 100, titleX: 50, titleY: 50, titleSize: 100,
  },
  {
    direction: "Lead with the format", title: "Blue Hour / Film", photoX: 72, photoSize: 50,
    symbolX: 12, symbolY: 19, symbolSize: 100, titleX: 34, titleY: 52, titleSize: 72,
  },
  {
    direction: "Lead with the story", title: "Last Light", photoX: 50, photoSize: 100,
    symbolX: 81, symbolY: 31, symbolSize: 210, titleX: 45, titleY: 59, titleSize: 95,
  },
] as const;
export const directions = options.map((option) => option.direction);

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
  const ref = references[reference] ?? references[0];
  return options.map((option, i): Layer[] => {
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
        x: option.photoX,
        size: option.photoSize,
      },
      {
        ...base,
        id: "emblem",
        label: "Symbol",
        x: option.symbolX,
        y: option.symbolY,
        size: option.symbolSize,
        color: i === 2 ? ref.color : ink,
      },
      {
        ...base,
        id: "caption",
        label: "Description",
        text: description,
        x: 23,
        y: 87,
        font: "Mono",
      },
      {
        ...base,
        id: "title",
        label: "Release title",
        text: option.title,
        x: option.titleX,
        y: option.titleY,
        font: i === 1 ? "Serif" : "Sans",
        size: option.titleSize,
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
  const current = scenes[session.draft];
  if (!current) return session;
  const scene = [...current];
  const index = scene.findIndex((l) => l.id === session.active);
  const target = index + step;
  // Keep the color plane behind the art.
  if (index === 0 || target < 1 || target >= scene.length) return session;
  const selected = scene[index];
  const adjacent = scene[target];
  if (!selected || !adjacent) return session;
  [scene[target], scene[index]] = [selected, adjacent];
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
