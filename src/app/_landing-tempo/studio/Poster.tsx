import {
  useRef,
  type CSSProperties,
  type KeyboardEvent,
  type PointerEvent,
} from "react";
import { clamp, ease, referenceArtwork, type Layer, type LayerId } from "./model";
import styles from "./studio.module.css";

type Editing = {
  active: LayerId;
  separated: boolean;
  panning: boolean;
  select: (id: LayerId) => void;
  move: (id: LayerId, x: number, y: number) => void;
};
type Props = {
  reference: number;
  draft: number;
  layers: Layer[];
  edit?: Editing;
  time?: number;
};

function layerStyle(
  layer: Layer,
  reference: number,
  draft: number,
  time?: number,
): CSSProperties {
  const { id, font, size, color, text } = layer;
  const t = time ?? 5000;
  const intro = ease(
    (t - (id === "caption" ? 1250 : id === "title" ? 520 : 100)) / 1000,
  );
  const scale = size / 100;
  const common = { color, top: layer.y + "%", left: layer.x + "%" };
  switch (id) {
    case "base":
      return {
        ...common,
        backgroundColor: color,
        width: "100%",
        height: "100%",
      };
    case "photo": {
      const poster = referenceArtwork(reference);
      return {
        ...common,
        backgroundImage: poster ? `url(${JSON.stringify(poster)})` : undefined,
        backgroundSize: "cover",
        backgroundPosition: "center",
        width: size + "%",
        height: (draft === 1 ? 184 : 100) * scale + "%",
        filter:
          draft === 2
            ? "grayscale(1) contrast(1.15) brightness(.68)"
            : "brightness(.86)",
        clipPath: "inset(0 " + (1 - intro) * 100 + "% 0 0)",
        transform:
          "translate(-50%, -50%) scale(" +
          (time === undefined ? 1 : 1.25 - (0.2 * t) / 5000) +
          ")",
      };
    }
    case "emblem":
      return {
        ...common,
        width: 10 * scale + "%",
        aspectRatio: 1,
        transform:
          "translate(-50%, -50%) rotate(" +
          (time === undefined ? 0 : 260 * intro + t / 32) +
          "deg) scale(" +
          intro +
          ")",
      };
    default: {
      const heading = id === "title";
      const length = text?.length || 1;
      const unit = heading
        ? Math.min(20, 130 / length)
        : Math.min(1.9, 57 / length);
      const ratio = time === undefined ? 1 : intro;
      return {
        ...common,
        fontSize: unit * scale + "cqw",
        fontFamily:
          font === "Serif"
            ? "var(--serif)"
            : font === "Mono"
              ? "var(--mono)"
              : "inherit",
        fontWeight: font === "Sans" ? 800 : 500,
        fontStyle: font === "Serif" ? "italic" : "normal",
        letterSpacing: heading ? "-.065em" : ".03em",
        opacity: ratio,
        transform:
          "translate(-50%, " +
          (-50 + 83 * (1 - ratio)) +
          "%) skewX(" +
          (ratio - 1) * 9 +
          "deg)",
        filter: "blur(" + (1 - ratio) * 1.2 + "cqw)",
      };
    }
  }
}

function Emblem() {
  return (
    <svg viewBox="0 0 100 100" aria-hidden="true" width="100%" height="100%">
      {Array.from({ length: 14 }, (_, i) => (
        <path
          key={i}
          transform={"rotate(" + (i * 360) / 14 + " 50 50)"}
          d="M46 1 H54 L52 37 H48Z"
          fill="currentColor"
        />
      ))}
    </svg>
  );
}

// The same proportional artboard renders thumbnails, direct manipulation and the film.
export function Poster({ reference, draft, layers, edit, time }: Props) {
  const drag = useRef<{
    x: number;
    y: number;
    u: number;
    v: number;
    w: number;
    h: number;
    pointer: number;
  } | null>(null);
  const board = useRef<HTMLSpanElement>(null);

  function begin(e: PointerEvent<HTMLButtonElement>, layer: Layer) {
    if (!edit || !board.current || !e.isPrimary || e.button !== 0) return;
    edit.select(layer.id);
    if (edit.separated) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    const bounds = board.current.getBoundingClientRect();
    drag.current = {
      x: e.clientX,
      y: e.clientY,
      u: layer.x,
      v: layer.y,
      pointer: e.pointerId,
      w: bounds.width,
      h: bounds.height,
    };
  }

  function move(e: PointerEvent<HTMLButtonElement>, layer: Layer) {
    const start = drag.current;
    if (
      !start ||
      e.pointerId !== start.pointer ||
      !e.currentTarget.hasPointerCapture(e.pointerId)
    )
      return;
    edit?.move(
      layer.id,
      clamp(start.u + (100 * (e.clientX - start.x)) / start.w, 4, 96),
      clamp(start.v + (100 * (e.clientY - start.y)) / start.h, 4, 96),
    );
  }

  function nudge(e: KeyboardEvent<HTMLButtonElement>, layer: Layer) {
    const delta = e.shiftKey ? 5 : 1;
    const x =
      e.key === "ArrowRight" ? delta : e.key === "ArrowLeft" ? -delta : 0;
    const y = e.key === "ArrowDown" ? delta : e.key === "ArrowUp" ? -delta : 0;
    if (!x && !y) return;
    e.preventDefault();
    edit?.move(layer.id, clamp(layer.x + x, 4, 96), clamp(layer.y + y, 4, 96));
  }

  return (
    <span
      ref={board}
      className={styles.poster}
      data-separated={edit?.separated}
      data-pan={edit?.panning}
    >
      {layers.map((layer, i) => {
        if (!layer.visible) return null;
        const content = layer.id === "emblem" ? <Emblem /> : layer.text;
        const props = {
          className: styles.layer,
          "data-layer": layer.id,
          style: layerStyle(layer, reference, draft, time),
        };
        const interactive = edit && layer.id !== "base";
        return (
          <span
            key={layer.id}
            className={styles.plane}
            style={
              edit?.separated
                ? { transform: "translateY(" + -37 * (i - 2) + "%)" }
                : undefined
            }
          >
            {interactive ? (
              <button
                {...props}
                aria-label={"Select " + layer.label + " on canvas"}
                aria-pressed={edit.active === layer.id}
                onPointerDown={(e) => begin(e, layer)}
                onPointerMove={(e) => move(e, layer)}
                onLostPointerCapture={() => {
                  drag.current = null;
                }}
                onKeyDown={(e) => nudge(e, layer)}
                onClick={() => edit.select(layer.id)}
              >
                {content}
              </button>
            ) : (
              <span {...props}>{content}</span>
            )}
          </span>
        );
      })}
    </span>
  );
}
