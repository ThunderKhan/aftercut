import { prepareArtwork } from "@/browser/prepare-artwork";
import { artworkErrorMessage, LocalArtworkError, MAX_ARTWORK_BYTES } from "@/services/artwork";
import { preparePrivateTextSource, privateTextByteLimit, TextSourceError, type PreparedTextSource } from "@/services/private-text";

export type BriefImage = {
  id: string;
  kind: "image";
  name: string;
  prepared: Awaited<ReturnType<typeof prepareArtwork>> & { resized: Blob };
};
export type BriefText = { id: string; kind: "text"; name: string; prepared: PreparedTextSource };
export type BriefReference = BriefImage | BriefText;
export type BriefReferenceIssue = { id: string; name: string; message: string };

export const briefReferenceAccept = "image/png,image/jpeg,text/plain,.png,.jpg,.jpeg,.txt";
export const briefImageLimit = 3;
export const briefTextLimit = 3;
const batchLimit = 12;

function safeName(name: string) {
  return name.length > 0 && name.length <= 200 && !/[/\\\u202a-\u202e\u2066-\u2069]/u.test(name) &&
    !Array.from(name).some(character => character.charCodeAt(0) < 32 || character.charCodeAt(0) === 127);
}

export async function prepareBriefReferenceFiles(files: readonly File[], existing: readonly BriefReference[]):
  Promise<{ items: BriefReference[]; issues: BriefReferenceIssue[] }> {
  const items: BriefReference[] = [];
  const issues: BriefReferenceIssue[] = [];
  let images = existing.filter(item => item.kind === "image").length;
  const texts = existing.flatMap(item => item.kind === "text" ? [item.prepared] : []);
  function reject(name: string, message: string) {
    issues.push({ id: crypto.randomUUID(), name, message });
  }

  // Limit how many files can be examined in one selection, even when none are
  // valid. Decode serially so several large artwork buffers cannot queue together.
  for (const file of files.slice(0, batchLimit)) {
    if (!safeName(file.name)) {
      reject("Unnamed file", "Choose a file with a short, plain name.");
      continue;
    }
    const mime = file.type.trim().toLowerCase();
    const imageMime = /\.png$/iu.test(file.name) ? "image/png" : /\.jpe?g$/iu.test(file.name) ? "image/jpeg" : null;
    if (imageMime) {
      if (images >= briefImageLimit) {
        reject(file.name, "Up to 3 images can be attached.");
        continue;
      }
      try {
        if (!file.size || file.size > MAX_ARTWORK_BYTES) throw new LocalArtworkError("size");
        if (mime && mime !== imageMime) throw new LocalArtworkError("type");
        // A browser may omit MIME. Still require bytes to match the extension.
        const prepared = await prepareArtwork(new Blob([file], { type: imageMime }), "keep-resized");
        if (!prepared.resized) throw new LocalArtworkError("decode");
        items.push({ id: crypto.randomUUID(), kind: "image", name: file.name, prepared: { ...prepared, resized: prepared.resized } });
        images++;
      } catch (error) {
        reject(file.name, artworkErrorMessage(error));
      }
    } else if (/\.txt$/iu.test(file.name)) {
      if (texts.length >= briefTextLimit) {
        reject(file.name, "Up to 3 text files can be attached.");
        continue;
      }
      try {
        if (mime && mime !== "text/plain") throw new TextSourceError("The file type does not match this text file extension.");
        if (!file.size || file.size > privateTextByteLimit) throw new TextSourceError("Choose a nonempty text file up to 128 KiB.");
        const prepared = preparePrivateTextSource(file.name, mime, new Uint8Array(await file.arrayBuffer()));
        if (texts.some(({ name, kind, text }) => name === prepared.name && kind === prepared.kind && text === prepared.text)) {
          throw new TextSourceError("This text file is already attached.");
        }
        items.push({ id: crypto.randomUUID(), kind: "text", name: file.name, prepared });
        texts.push(prepared);
      } catch (error) {
        reject(file.name, error instanceof TextSourceError ? error.message : "Could not read this text file.");
      }
    } else {
      reject(file.name, "Choose a PNG, JPEG or UTF-8 .txt file.");
    }
  }
  if (files.length > batchLimit) {
    const skipped = files.length - batchLimit;
    reject("Additional files", `${skipped} ${skipped === 1 ? "file was" : "files were"} not checked. Select fewer files at once.`);
  }
  return { items, issues };
}
