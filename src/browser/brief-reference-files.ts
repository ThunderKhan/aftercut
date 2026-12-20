import { prepareArtwork } from "@/browser/prepare-artwork";
import { artworkErrorMessage, briefArtworkLimits, LocalArtworkError } from "@/services/artwork";
import { preparePrivateTextSource, privateTextByteLimit, privateTextBytes, privateTextSourceLimit, privateTextTotalByteLimit, TextSourceError, type PreparedTextSource } from "@/services/private-text";

export type BriefImage = {
  id: string;
  kind: "image";
  name: string;
  prepared: Awaited<ReturnType<typeof prepareArtwork>> & { resized: Blob };
};
export type BriefText = { id: string; kind: "text"; name: string; prepared: PreparedTextSource };
export type BriefReference = BriefImage | BriefText;
export type BriefReferenceIssue = { id: string; name: string; message: string };

export const briefReferenceAccept = "image/png,image/jpeg,text/plain,application/x-subrip,.png,.jpg,.jpeg,.txt,.srt";
export const briefReferenceLimit = privateTextSourceLimit;
const batchLimit = 32;
const resizedImageTotalByteLimit = 24 * 1024 * 1024;

function safeName(name: string) {
  return name.length > 0 && name.length <= 200 && !/[/\\\u202a-\u202e\u2066-\u2069]/u.test(name) &&
    !Array.from(name).some(character => character.charCodeAt(0) < 32 || character.charCodeAt(0) === 127);
}

export async function prepareBriefReferenceFiles(files: readonly File[], existing: readonly BriefReference[]):
  Promise<{ items: BriefReference[]; issues: BriefReferenceIssue[] }> {
  const items: BriefReference[] = [];
  const issues: BriefReferenceIssue[] = [];
  let imageBytes = existing.reduce((bytes, item) => item.kind === "image" ? bytes + item.prepared.resized.size : bytes, 0);
  const texts = existing.flatMap(item => item.kind === "text" ? [item.prepared] : []);
  let textBytes = privateTextBytes(texts);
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
    if (existing.length + items.length >= briefReferenceLimit) {
      reject(file.name, "You can attach up to " + briefReferenceLimit + " files. Remove one to attach another.");
      continue;
    }
    if (imageMime) {
      try {
        if (!file.size || file.size > briefArtworkLimits.maxBytes) throw new LocalArtworkError("size");
        if (mime && mime !== imageMime) throw new LocalArtworkError("type");
        // A browser may omit MIME. Still require bytes to match the extension.
        const prepared = await prepareArtwork(new Blob([file], { type: imageMime }), "keep-resized", briefArtworkLimits);
        if (!prepared.resized) throw new LocalArtworkError("decode");
        if (imageBytes + prepared.resized.size > resizedImageTotalByteLimit) {
          reject(file.name, "These images are too large together. Remove one or use a smaller image.");
          continue;
        }
        items.push({ id: crypto.randomUUID(), kind: "image", name: file.name, prepared: { ...prepared, resized: prepared.resized } });
        imageBytes += prepared.resized.size;
      } catch (error) {
        reject(file.name, error instanceof LocalArtworkError && (error.code === "size" || error.code === "dimensions")
          ? "This image is too large or empty. Try a smaller JPG or PNG." : artworkErrorMessage(error));
      }
    } else if (/\.(txt|srt)$/iu.test(file.name)) {
      const isSubtitle = /\.srt$/iu.test(file.name);
      try {
        // The shared subtitle parser owns its MIME and syntax rules. Preserve
        // the ordinary TXT preflight so mislabeled TXT is not read at all.
        if (!isSubtitle && mime && mime !== "text/plain") throw new TextSourceError("The file type does not match this text file extension.");
        if (!file.size) throw new TextSourceError(isSubtitle ? "Choose a .srt file with some captions in it." : "Choose a .txt file with some text in it.");
        if (file.size > privateTextByteLimit) throw new TextSourceError(isSubtitle
          ? "This subtitle file is too large. Try attaching a shorter .srt file."
          : "This note is too large. Try splitting it into smaller .txt files.");
        if (textBytes + file.size > privateTextTotalByteLimit) {
          throw new TextSourceError("These notes are too large together. Remove one or attach a shorter note.");
        }
        const prepared = preparePrivateTextSource(file.name, mime, new Uint8Array(await file.arrayBuffer()));
        if (texts.some(({ name, kind, text }) => name === prepared.name && kind === prepared.kind && text === prepared.text)) {
          throw new TextSourceError("This text file is already attached.");
        }
        items.push({ id: crypto.randomUUID(), kind: "text", name: file.name, prepared });
        texts.push(prepared);
        textBytes += prepared.bytes;
      } catch (error) {
        const message = error instanceof TextSourceError
          ? !isSubtitle && error.message.includes("UTF-8")
            ? "We couldn’t read this note. Save it as a plain-text (.txt) file and try again."
            : error.message
          : "Could not read this text file.";
        reject(file.name, message);
      }
    } else {
      reject(file.name, "Choose a JPG or PNG image, a plain-text (.txt) note, or an .srt subtitle file.");
    }
  }
  if (files.length > batchLimit) {
    const skipped = files.length - batchLimit;
    reject("Additional files", `${skipped} ${skipped === 1 ? "file was" : "files were"} not checked. Select fewer files at once.`);
  }
  return { items, issues };
}
