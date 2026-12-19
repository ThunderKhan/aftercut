import {
  artworkMetadata, checkedDimensions, inspectArtwork, LocalArtworkError, MAX_NORMALIZED_BYTES, standardArtworkLimits, type ArtworkLimits,
  NORMALIZED_EDGE, paletteFromPixels, type ArtworkMetadata, type ArtworkRetention,
} from "@/services/artwork";

export async function prepareArtwork(
  file: Blob,
  retention: ArtworkRetention,
  limits: ArtworkLimits = standardArtworkLimits,
): Promise<{ artwork: ArtworkMetadata; resized?: Blob }> {
  if (!file.size || file.size > limits.maxBytes) throw new LocalArtworkError("size");
  const bytes = await file.arrayBuffer();
  const inspected = inspectArtwork(bytes, file.type, limits);
  let bitmap: ImageBitmap;
  try {
    bitmap = await createImageBitmap(new Blob([bytes], { type: inspected.mime }), { imageOrientation: "from-image" });
  } catch {
    throw new LocalArtworkError("decode");
  }
  const canvas = document.createElement("canvas");
  try {
    const { width, height } = checkedDimensions(bitmap.width, bitmap.height, limits);
    if (!((width === inspected.width && height === inspected.height) ||
        (width === inspected.height && height === inspected.width))) throw new LocalArtworkError("corrupt");
    const ratio = Math.min(1, NORMALIZED_EDGE / Math.max(width, height));
    canvas.width = Math.max(1, Math.round(width * ratio));
    canvas.height = Math.max(1, Math.round(height * ratio));
    const context = canvas.getContext("2d", { willReadFrequently: true, colorSpace: "srgb" });
    if (!context) throw new LocalArtworkError("decode");
    context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    const palette = paletteFromPixels(context.getImageData(0, 0, canvas.width, canvas.height).data);
    if (!palette.length) throw new LocalArtworkError("empty");
    const artwork = artworkMetadata.parse({
      id: crypto.randomUUID(), mime: inspected.mime, width: canvas.width, height: canvas.height, palette, retention,
    });
    if (retention === "discard-image") return { artwork };
    // Pixel-only canvas encoding does not carry over EXIF, XMP, GPS, or the source filename.
    const resized = await new Promise<Blob | null>(resolve => canvas.toBlob(resolve, "image/png"));
    if (!resized || resized.type !== "image/png" || resized.size > MAX_NORMALIZED_BYTES) throw new LocalArtworkError("decode");
    return { artwork, resized };
  } finally {
    bitmap.close();
    canvas.width = canvas.height = 0;
  }
}
