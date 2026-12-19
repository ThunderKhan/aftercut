import { accountAvatarLimits, avatarNormalizedMetadata, avatarRasterInput } from "@/services/account-avatar-lifecycle";
import { checkedDimensions, inspectArtwork, LocalArtworkError } from "@/services/artwork";

const inputLimits = { maxBytes: accountAvatarLimits.inputBytes, maxPixels: accountAvatarLimits.inputPixels };

/** Prepare local pixels only. The result does not grant upload permission. */
export async function prepareAccountAvatar(file: Blob) {
  if (!file.size || file.size > inputLimits.maxBytes) throw new LocalArtworkError("size");
  if (!avatarRasterInput.safeParse({ mime: file.type, bytes: file.size }).success) throw new LocalArtworkError("type");

  let bytes: ArrayBuffer;
  try { bytes = await file.arrayBuffer(); }
  catch { throw new LocalArtworkError("decode"); }
  const inspected = inspectArtwork(bytes, file.type, inputLimits);
  let bitmap: ImageBitmap;
  try {
    bitmap = await createImageBitmap(new Blob([bytes], { type: inspected.mime }), { imageOrientation: "from-image" });
  } catch {
    throw new LocalArtworkError("decode");
  }
  let canvas: HTMLCanvasElement | undefined;
  try {
    const { width, height } = checkedDimensions(bitmap.width, bitmap.height, inputLimits);
    // EXIF orientation may account for a swapped pair, not arbitrary dimensions.
    if (!((width === inspected.width && height === inspected.height) ||
      (width === inspected.height && height === inspected.width))) throw new LocalArtworkError("corrupt");
    const crop = Math.min(width, height);
    const edge = Math.min(crop, accountAvatarLimits.normalizedEdge);
    canvas = document.createElement("canvas");
    canvas.width = edge;
    canvas.height = edge;
    const context = canvas.getContext("2d", { colorSpace: "srgb" });
    if (!context) throw new LocalArtworkError("decode");
    context.imageSmoothingQuality = "high";
    context.drawImage(bitmap, (width - crop) / 2, (height - crop) / 2, crop, crop, 0, 0, edge, edge);
    // Re-encode just drawn pixels (including alpha). Never retain source bytes,
    // filename, EXIF, or other source metadata in the resulting PNG.
    const blob = await new Promise<Blob | null>(resolve => canvas!.toBlob(resolve, "image/png"));
    const metadata = blob && avatarNormalizedMetadata.safeParse({ mime: blob.type, bytes: blob.size, width: edge, height: edge });
    if (!blob || !metadata || !metadata.success) throw new LocalArtworkError("decode");
    return { blob, metadata: metadata.data };
  } finally {
    try { bitmap.close(); }
    finally { if (canvas) { canvas.width = 0; canvas.height = 0; } }
  }
}
