"use client";

import { useEffect, useId, useRef, useState } from "react";

import { inspectArtwork } from "@/services/artwork";
import { InferenceProviderMark } from "./ProviderModelPicker";
import styles from "./provider-model-picker.module.css";

const maxIconBytes = 256 * 1024;
const maxIconEdge = 512;
const previewEdge = 56;

// Local presentation only. No URL input, blob URL, upload, project data,
// credential data, storage writes, or callback returning the original bytes.
export function CustomProviderMarkPreview({ label, disabled }: { label: string; disabled?: boolean }) {
  const id = useId();
  const canvas = useRef<HTMLCanvasElement>(null);
  const interrupt = useRef(0);
  const [state, setState] = useState<"empty" | "loading" | "ready" | "invalid">("empty");

  useEffect(() => () => { interrupt.current++; }, []);

  async function read(file: File) {
    const request = ++interrupt.current;
    setState("loading");
    try {
      if (file.size === 0 || file.size > maxIconBytes) throw new Error("Unsupported icon size");
      const bytes = await file.arrayBuffer();
      const size = inspectArtwork(bytes, file.type);
      if (request !== interrupt.current) return;
      if (size.width > maxIconEdge || size.height > maxIconEdge) throw new Error("Unsupported icon dimensions");
      const image = await createImageBitmap(new Blob([bytes], { type: size.mime }), { imageOrientation: "from-image" });
      try {
        if (request !== interrupt.current) return;
        if (image.width < 1 || image.height < 1 || image.width > maxIconEdge || image.height > maxIconEdge) {
          throw new Error("Unsupported decoded dimensions");
        }
        const context = canvas.current?.getContext("2d");
        if (!context) throw new Error("Icon preview unavailable");
        const scale = previewEdge / Math.max(image.width, image.height);
        const width = image.width * scale, height = image.height * scale;
        context.clearRect(0, 0, previewEdge, previewEdge);
        context.drawImage(image, (previewEdge - width) / 2, (previewEdge - height) / 2, width, height);
        setState("ready");
      } finally {
        image.close();
      }
    } catch {
      if (request === interrupt.current) setState("invalid");
    }
  }

  function clear() {
    interrupt.current++;
    canvas.current?.getContext("2d")?.clearRect(0, 0, previewEdge, previewEdge);
    setState("empty");
  }

  return (
    <div className={styles.customPreview}>
      <div className={styles.provider}>
        {state !== "ready" && <InferenceProviderMark hostId="custom" label={label.trim() || "Custom provider"} />}
        <canvas ref={canvas} width={previewEdge} height={previewEdge} className={styles.customIcon} hidden={state !== "ready"} aria-hidden="true" />
        <span dir="auto">{label.trim() || "Custom provider"}</span>
      </div>
      <label htmlFor={id}>Preview a local provider icon</label>
      <input id={id} type="file" accept=".png,.jpeg,.jpg,image/png,image/jpeg" disabled={disabled}
        aria-describedby={id + "-hint"} onChange={event => {
          const file = event.currentTarget.files?.item(0);
          event.currentTarget.value = "";
          if (file && !disabled) void read(file);
        }} />
      <p id={id + "-hint"}>Still PNG or JPEG, up to 256 KiB and 512 × 512. The icon stays in this preview and isn’t saved or sent.</p>
      {state === "ready" && <button type="button" disabled={disabled} onClick={clear}>Use initials instead</button>}
      <p role="status" className={state === "empty" ? "sr-only" : undefined}>
        {state === "loading" ? "Opening the icon locally…" : state === "ready" ? "Local icon shown." :
          state === "invalid" ? "Couldn’t preview that icon. Choose a supported PNG or JPEG, or keep the initials." : ""}
      </p>
    </div>
  );
}
