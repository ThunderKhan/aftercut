"use client";

import { useEffect, useRef, useState } from "react";

import { getGuestPreviewArtwork, type GuestEditorialScope } from "@/browser/guest-project-store";

import { ReleasePreview } from "./release-preview";
import styles from "./release-lens.module.css";

type Props = {
  scope: GuestEditorialScope;
  artworkId: string | null;
  title: string;
  description: string;
  stale: boolean;
  hashtags?: string;
};

// No object URLs, original files, image optimizer or network requests. Mount
// only after a deliberate choice, and abandon an in-flight decode on dismissal.
function LocalCover({ scope, artworkId }: { scope: GuestEditorialScope; artworkId: string }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [phase, setPhase] = useState<"loading" | "ready" | "error">("loading");

  useEffect(() => {
    const target = canvas.current;
    if (!target) return;
    let active = true;

    async function showCover(element: HTMLCanvasElement) {
      const blob = await getGuestPreviewArtwork(scope, artworkId);
      if (!active) return;
      const image = await createImageBitmap(blob);
      try {
        if (!active) return;
        element.width = image.width;
        element.height = image.height;
        const context = element.getContext("2d");
        if (!context) throw new Error("Canvas unavailable");
        context.drawImage(image, 0, 0);
        setPhase("ready");
      } finally {
        image.close();
      }
    }

    void showCover(target).catch(() => { if (active) setPhase("error"); });
    return () => {
      active = false;
      target.width = target.height = 0;
    };
  }, [scope, artworkId]);

  return (
    <div className={styles.artwork}>
      <canvas ref={canvas} hidden={phase !== "ready"} role="img" aria-label="Saved artwork, shown only on this device" />
      {phase !== "ready" && <p role="status">
        {phase === "loading" ? "Opening artwork…" : "Can’t open this image. Turn the preview off and on to retry."}
      </p>}
    </div>
  );
}

// A view of the editor fields, not an approved projection or an export.
// Width, clipping and private artwork are transient display preferences.
export function ReleaseLens({ scope, artworkId, title, description, hashtags = "", stale }: Props) {
  const [showArtwork, setShowArtwork] = useState(false);
  const cover = !stale && showArtwork ? artworkId : null;

  useEffect(() => {
    if (!cover) return;
    function hide() { setShowArtwork(false); }
    function onVisibility() { if (document.hidden) hide(); }
    document.addEventListener("visibilitychange", onVisibility);
    window.addEventListener("pagehide", hide);
    window.addEventListener("blur", hide);
    return () => {
      document.removeEventListener("visibilitychange", onVisibility);
      window.removeEventListener("pagehide", hide);
      window.removeEventListener("blur", hide);
    };
  }, [cover]);

  return (
    <ReleasePreview title={title} description={description} hashtags={hashtags}
      artwork={cover && <LocalCover key={cover} scope={scope} artworkId={cover} />}
      controls={<>
        {stale ? <p>Saved revision changed. Only your local text is shown.</p> :
          artworkId ? (
            <label>
              <input type="checkbox" checked={showArtwork} onChange={event => setShowArtwork(event.currentTarget.checked)} />
              Show saved artwork here only
            </label>
          ) : <p>Text only. No image was kept for this draft.</p>}
        {cover && <p className={styles.note}>Artwork stays on this device and hides when you leave this window.</p>}
      </>} />
  );
}
