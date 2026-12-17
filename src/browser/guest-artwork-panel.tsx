"use client";

import { useId, useRef, useState, type FormEvent } from "react";

import { GuestProjectError, guestStorageMessage, removeGuestArtwork, saveGuestArtwork } from "@/browser/guest-project-store";
import { artworkErrorMessage, type ArtworkRetention } from "@/services/artwork";
import type { GuestProject } from "@/services/guest-project";

type Props = { project: GuestProject; onProjectChange: (project: GuestProject) => void };

export function GuestArtworkPanel({ project, onProjectChange }: Props) {
  const prefix = useId();
  const fileInput = useRef<HTMLInputElement>(null);
  const working = useRef(false);
  const [file, setFile] = useState<File | null>(null);
  const [retention, setRetention] = useState<ArtworkRetention>("discard-image");
  const [pending, setPending] = useState<"extract" | "remove" | null>(null);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");

  async function change(action: "extract" | "remove") {
    if (working.current || (action === "extract" && !file)) return;
    working.current = true;
    setPending(action);
    setError("");
    setNotice("");
    try {
      const updated = action === "extract" && file
        ? await saveGuestArtwork(project, file, retention)
        : await removeGuestArtwork(project);
      onProjectChange(updated);
      if (fileInput.current) fileInput.current.value = "";
      setFile(null);
      setNotice(action === "remove" ? "Artwork and palette removed from this browser." : "Local palette saved.");
    } catch (issue) {
      setError(issue instanceof GuestProjectError ? guestStorageMessage(issue) : artworkErrorMessage(issue));
    } finally {
      working.current = false;
      setPending(null);
    }
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    void change("extract");
  }

  return (
    <section aria-labelledby={prefix + "-title"} className="min-w-0 rounded-2xl border border-current/20 p-4 text-left sm:p-6">
      <p className="text-xs font-medium uppercase tracking-widest">Local artwork · Optional</p>
      <h2 id={prefix + "-title"} className="mt-1 text-xl font-semibold tracking-tight">Color palette</h2>
      <p id={prefix + "-privacy"} className="mt-2 max-w-prose text-sm">
        Aftercut extracts colors on this device. Nothing is uploaded or sent to a provider.
        Any future transfer would require separate consent and disclosure of provider terms.
      </p>

      <form onSubmit={submit} aria-describedby={prefix + "-privacy"} className="mt-4 flex max-w-lg flex-col gap-3">
        <label htmlFor={prefix + "-file"} className="text-sm font-medium">Cover or poster</label>
        <input
          id={prefix + "-file"}
          ref={fileInput}
          type="file"
          accept="image/png,image/jpeg,.png,.jpg,.jpeg"
          aria-describedby={prefix + "-limits"}
          className="min-h-11 w-full min-w-0 rounded-md border border-current/30 p-2 text-sm"
          disabled={!!pending}
          onChange={event => { setFile(event.currentTarget.files?.item(0) ?? null); setError(""); }}
        />
        <p id={prefix + "-limits"} className="text-xs">Still PNG or RGB / grayscale JPEG. Up to 5 MiB and 12 megapixels.</p>
        <label htmlFor={prefix + "-retention"} className="text-sm font-medium">Keep on this device</label>
        <select
          id={prefix + "-retention"}
          value={retention}
          disabled={!!pending}
          onChange={event => setRetention(event.currentTarget.value === "keep-resized" ? "keep-resized" : "discard-image")}
          className="min-h-11 min-w-0 rounded-md border border-current/30 bg-transparent p-2 text-sm"
        >
          <option value="discard-image">Keep only colors; discard the image after extraction</option>
          <option value="keep-resized">Keep the resized PNG until deleted</option>
        </select>
        <p className="text-xs">The original file and its metadata are never stored by Aftercut.</p>
        <button type="submit" disabled={!file || !!pending} className="min-h-11 self-start rounded-full bg-[#ec4e02] px-4 text-sm font-semibold text-[#0e0e0f] disabled:opacity-60">
          {project.artwork ? "Replace local palette" : "Extract local palette"}
        </button>
      </form>

      <p role="status" className={pending || notice ? "mt-3 text-sm" : "sr-only"}>
        {pending === "extract" ? "Extracting colors on this device…" : pending === "remove" ? "Removing artwork…" : notice}
      </p>
      {error && <p role="alert" className="mt-3 text-sm">{error}</p>}

      {project.artwork && (
        <div className="mt-5 space-y-3 border-t border-current/20 pt-4">
          <h3 className="text-sm font-semibold">Saved colors</h3>
          <ul className="grid grid-cols-2 gap-2 sm:grid-cols-5">
            {project.artwork.palette.map(color => (
              <li className="min-w-0 overflow-hidden rounded-lg border border-current/20" key={color.hex}>
                <span aria-hidden="true" className="block h-11" style={{ backgroundColor: color.hex }} />
                <span className="block px-2 py-1 text-xs tabular-nums">{color.hex} · {Math.round(color.percent)}%</span>
              </li>
            ))}
          </ul>
          <p className="text-xs">
            {project.artwork.retention === "keep-resized"
              ? "A metadata-free " + project.artwork.width + " × " + project.artwork.height + " PNG is kept in this browser."
              : "Palette only. No copy of the image is stored."}
          </p>
          <button type="button" disabled={!!pending} onClick={() => void change("remove")} className="min-h-11 rounded-full border border-current/30 px-4 text-sm font-medium">
            Remove artwork and palette
          </button>
        </div>
      )}
    </section>
  );
}
