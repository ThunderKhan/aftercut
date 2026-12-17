import { useRef, useState, type Dispatch, type SetStateAction } from "react";
import {
  ArrowDown,
  ArrowUp,
  Asterisk,
  Eye,
  EyeOff,
  Hand,
  ImageIcon,
  Layers,
  Maximize,
  Minus,
  MousePointer2,
  Plus,
  Square,
  Type,
  type LucideIcon,
} from "./icons";
import {
  changeLayer,
  clamp,
  reorder,
  type Layer,
  type LayerId,
  type Session,
} from "./model";
import { Poster } from "./Poster";
import styles from "./studio.module.css";

type Props = {
  session: Session;
  update: Dispatch<SetStateAction<Session>>;
};

const icons: Record<LayerId, LucideIcon> = {
  base: Square,
  title: Type,
  caption: Type,
  emblem: Asterisk,
  photo: ImageIcon,
};

export function Editor({ session, update }: Props) {
  const { active, scenes, draft, reference, tour, elapsed } = session;
  const layers = scenes[draft] ?? [];
  const index = layers.findIndex((l) => l.id === active);
  const selected = layers[index];
  const [hand, setHand] = useState(false);
  const [split, setSplit] = useState(false);
  const [zoom, setZoom] = useState(100);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const start = useRef({ x: 0, y: 0 });
  const separated = tour ? elapsed < 1500 : split;
  function select(active: LayerId) {
    update((prev) => ({ ...prev, active }));
    setSplit(false);
    setHand(false);
  }
  function change(patch: Partial<Layer>, id = active) {
    update((prev) => changeLayer({ ...prev, active: id }, patch));
  }
  function fit() {
    setZoom(100);
    setPan({ x: 0, y: 0 });
  }

  if (!selected) return null;

  return (
    <div className={styles.editor}>
      <div className={styles.workbench}>
        <div
          className={styles.viewport}
          data-hand={hand}
          onPointerDown={(e) => {
            if (!hand || !e.isPrimary || e.button !== 0) return;
            start.current = { x: e.clientX - pan.x, y: e.clientY - pan.y };
            e.currentTarget.setPointerCapture(e.pointerId);
          }}
          onPointerMove={(e) => {
            if (!hand || !e.currentTarget.hasPointerCapture(e.pointerId))
              return;
            const box = e.currentTarget.getBoundingClientRect();
            setPan({
              x: clamp(
                e.clientX - start.current.x,
                -box.width * 0.6,
                box.width * 0.6,
              ),
              y: clamp(
                e.clientY - start.current.y,
                -box.height * 0.6,
                box.height * 0.6,
              ),
            });
          }}
        >
          <div
            className={styles.sheet}
            style={{
              translate: pan.x + "px " + pan.y + "px",
              scale: zoom / 100,
            }}
          >
            <Poster
              layers={layers}
              reference={reference}
              draft={draft}
              edit={{
                active,
                separated,
                panning: hand,
                select,
                move: (id, x, y) => change({ x, y }, id),
              }}
            />
          </div>
        </div>
        <div className={styles.tools} role="group" aria-label="Canvas controls">
          <button
            aria-pressed={!hand && !separated}
            aria-label="Select"
            title="Select"
            onClick={() => select(active)}
          >
            <MousePointer2 size={16} />
          </button>
          <button
            aria-pressed={hand}
            aria-label="Pan"
            title="Pan"
            onClick={() => {
              setHand(!hand);
              setSplit(false);
            }}
          >
            <Hand size={16} />
          </button>
          <button
            aria-pressed={separated}
            aria-label="Separate layers"
            title="Separate layers"
            onClick={() => {
              setSplit(!separated);
              setHand(false);
              fit();
            }}
          >
            <Layers size={16} />
          </button>
          <i />
          <button
            aria-label="Zoom out"
            title="Zoom out"
            disabled={zoom === 50}
            onClick={() => setZoom(zoom - 25)}
          >
            <Minus size={16} />
          </button>
          <span>{zoom}%</span>
          <button
            aria-label="Zoom in"
            title="Zoom in"
            disabled={zoom === 200}
            onClick={() => setZoom(zoom + 25)}
          >
            <Plus size={16} />
          </button>
          <button aria-label="Fit canvas" title="Fit canvas" onClick={fit}>
            <Maximize size={15} />
          </button>
        </div>
      </div>
      <div className={styles.inspector}>
        <div className={styles.layerPanel}>
          <div className={styles.panelHeader}>
            <span>Layers</span>
            <button
              aria-label="Send backward"
              title="Send backward"
              disabled={index <= 1}
              onClick={() => update((s) => reorder(s, -1))}
            >
              <ArrowDown size={16} />
            </button>
            <button
              aria-label="Bring forward"
              title="Bring forward"
              disabled={index === 0 || index === layers.length - 1}
              onClick={() => update((s) => reorder(s, 1))}
            >
              <ArrowUp size={16} />
            </button>
          </div>
          {[...layers].reverse().map((item) => {
            const Icon = icons[item.id];
            const EyeIcon = item.visible ? Eye : EyeOff;
            return (
              <div
                key={item.id}
                className={styles.layerRow}
                data-active={item.id === active}
              >
                <button
                  aria-pressed={item.id === active}
                  onClick={() => select(item.id)}
                >
                  <Icon size={15} />
                  {item.label}
                </button>
                <button
                  aria-label={(item.visible ? "Hide " : "Show ") + item.label}
                  onClick={() => change({ visible: !item.visible }, item.id)}
                >
                  <EyeIcon size={15} />
                </button>
              </div>
            );
          })}
        </div>
        <div className={styles.properties}>
          <div className={styles.panelHeader}>{selected.label}</div>
          {selected.text !== undefined && (
            <input
              aria-label={selected.label + " text"}
              value={selected.text}
              type="text"
              maxLength={active === "title" ? 24 : 42}
              onChange={(e) => change({ text: e.target.value })}
            />
          )}
          {active !== "photo" && (
            <div className={styles.fieldRow}>
              <label className={styles.swatch}>
                <input
                  aria-label={selected.label + " color"}
                  type="color"
                  value={selected.color}
                  onChange={(e) => change({ color: e.target.value })}
                />
                {selected.color.toUpperCase()}
              </label>
              {selected.font && (
                <select
                  value={selected.font}
                  aria-label={selected.label + " font"}
                  onChange={(e) => {
                    const font = e.currentTarget.value;
                    if (font === "Sans" || font === "Serif" || font === "Mono") {
                      change({ font });
                    }
                  }}
                >
                  <option>Sans</option>
                  <option>Serif</option>
                  <option>Mono</option>
                </select>
              )}
            </div>
          )}
          {active !== "base" && (
            <label className={styles.size}>
              <span>Size</span>
              <input
                aria-label={selected.label + " size"}
                type="range"
                min={35}
                max={220}
                step={1}
                value={selected.size}
                onChange={(e) => change({ size: Number(e.target.value) })}
              />
              <span>{selected.size}%</span>
            </label>
          )}
          {!selected.visible && (
            <span className={styles.help}>Layer hidden</span>
          )}
          {active === "base" && (
            <span className={styles.help}>Behind all layers</span>
          )}
          {active === "photo" && (
            <span className={styles.help}>Drag the image to reframe it.</span>
          )}
        </div>
      </div>
    </div>
  );
}
