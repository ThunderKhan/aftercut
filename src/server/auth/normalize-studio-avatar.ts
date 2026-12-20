import "server-only";

import sharp from "sharp";
import { accountAvatarLimits, avatarNormalizedMetadata } from "@/services/account-avatar-lifecycle";
import { inspectArtwork } from "@/services/artwork";

const maxEdge = accountAvatarLimits.normalizedEdge;
const maxBytes = accountAvatarLimits.normalizedBytes;
const maxPixels = maxEdge * maxEdge;
const png = "image/png";
let decoders = 0;

export type NormalizedStudioAvatar = { bytes: Uint8Array<ArrayBuffer>; width: number; height: number };

// Accept the existing browser cropper's output. Decode fully on the server,
// then re-encode only verified pixels; do not keep source metadata.
export async function normalizePreparedStudioAvatar(input: Uint8Array, signal: AbortSignal): Promise<NormalizedStudioAvatar | null> {
  if (signal.aborted || !input.byteLength || input.byteLength > maxBytes || decoders >= 3) return null;
  decoders += 1;
  try {
    const source = Uint8Array.from(input);
    const header = inspectArtwork(source.buffer, png, { maxBytes, maxPixels });
    if (header.width !== header.height || header.width > maxEdge) return null;
    const raster = sharp(source, {
      limitInputPixels: maxPixels, limitInputChannels: 4, failOn: "warning", ignoreIcc: true,
      sequentialRead: true, pages: 1, unlimited: false,
    }).timeout({ seconds: 3 });
    const metadata = await raster.metadata();
    if (signal.aborted || metadata.format !== "png" || (metadata.pages ?? 1) !== 1 ||
        metadata.width !== header.width || metadata.height !== header.height) return null;

    const { data, info } = await raster.toColourspace("srgb")
      .png({ compressionLevel: 9, palette: false }).toBuffer({ resolveWithObject: true });
    const bounded = avatarNormalizedMetadata.safeParse({
      mime: png, bytes: data.length, width: info.width, height: info.height,
    });
    if (signal.aborted || !bounded.success || info.width !== header.width || info.height !== header.height) return null;
    return { bytes: Uint8Array.from(data), width: info.width, height: info.height };
  } catch {
    return null;
  } finally {
    decoders -= 1;
  }
}

export async function readStudioAvatarPng(request: Request, signal: AbortSignal) {
  const declared = request.headers.get("content-length");
  if (request.headers.get("content-type")?.toLowerCase() !== png || !request.body || signal.aborted ||
      (declared !== null && (!/^[0-9]+$/u.test(declared) || Number(declared) > maxBytes))) {
    void request.body?.cancel().catch(() => {});
    return null;
  }
  const bytes = new Uint8Array(maxBytes);
  const reader = request.body.getReader();
  let size = 0;
  function cancel() { void reader.cancel().catch(() => {}); }
  signal.addEventListener("abort", cancel, { once: true });
  try {
    for (;;) {
      if (signal.aborted) return null;
      const { done, value } = await reader.read();
      if (done) return !signal.aborted && size > 0 && (declared === null || Number(declared) === size)
        ? bytes.subarray(0, size) : null;
      if (size + value.byteLength > maxBytes) { cancel(); return null; }
      bytes.set(value, size);
      size += value.byteLength;
    }
  } catch {
    return null;
  } finally {
    signal.removeEventListener("abort", cancel);
    reader.releaseLock();
  }
}
