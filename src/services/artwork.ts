import { z } from "zod";

export const MAX_ARTWORK_BYTES = 5 * 1024 * 1024;
const MAX_IMAGE_EDGE = 8192;
const MAX_IMAGE_PIXELS = 12_000_000;
export const briefArtworkLimits = { maxBytes: 20 * 1024 * 1024, maxPixels: 24_000_000 } as const;
export const standardArtworkLimits = { maxBytes: MAX_ARTWORK_BYTES, maxPixels: MAX_IMAGE_PIXELS } as const;
export type ArtworkLimits = Readonly<{ maxBytes: number; maxPixels: number }>;
export const NORMALIZED_EDGE = 640;
export const MAX_NORMALIZED_BYTES = 2 * 1024 * 1024;

export const artworkRetention = z.enum(["discard-image", "keep-resized"]);
export type ArtworkRetention = z.infer<typeof artworkRetention>;

const swatch = z.strictObject({ hex: z.string().regex(/^#[\dA-F]{6}$/), percent: z.number().positive().max(100) });
export const artworkMetadata = z.strictObject({
  id: z.uuid(), mime: z.enum(["image/png", "image/jpeg"]),
  width: z.int().min(1).max(NORMALIZED_EDGE), height: z.int().min(1).max(NORMALIZED_EDGE),
  palette: z.array(swatch).min(1).max(5),
  retention: artworkRetention,
});
export type ArtworkMetadata = z.infer<typeof artworkMetadata>;
type Mime = ArtworkMetadata["mime"];

type Rejection = "size" | "type" | "dimensions" | "corrupt" | "decode" | "empty";
export class LocalArtworkError extends Error {
  constructor(readonly code: Rejection) {
    super(code);
  }
}

export function artworkErrorMessage(error: unknown): string {
  if (!(error instanceof LocalArtworkError)) return "Could not prepare this artwork.";
  switch (error.code) {
    case "size": return "Choose a PNG or JPEG that is 5 MiB or smaller.";
    case "type": return "Choose a supported PNG or JPEG with a matching file type. Animated images are not supported.";
    case "dimensions": return "Choose artwork under 12 megapixels and no more than 8192 pixels on either edge.";
    case "corrupt": return "This image is incomplete or damaged.";
    case "decode": return "This browser could not prepare the image. Try another PNG or JPEG.";
    case "empty": return "The image does not have any visible colors.";
  }
}

export function checkedDimensions(width: number, height: number, limits: ArtworkLimits = standardArtworkLimits) {
  if (width < 1 || height < 1 || width > MAX_IMAGE_EDGE || height > MAX_IMAGE_EDGE || width * height > limits.maxPixels) {
    throw new LocalArtworkError("dimensions");
  }
  return { width, height };
}

const pngHeader = [137, 80, 78, 71, 13, 10, 26, 10] as const;

function sniffPng(view: DataView, limits: ArtworkLimits) {
  let dimensions: ReturnType<typeof checkedDimensions> | undefined;
  let imageData = false;
  for (let at = 8; at + 12 <= view.byteLength;) {
    const length = view.getUint32(at);
    const type = view.getUint32(at + 4);
    const end = at + 12 + length;
    if (end > view.byteLength) break;
    if (at === 8) {
      if (type !== 0x49484452 || length !== 13) break; // IHDR
      dimensions = checkedDimensions(view.getUint32(at + 8), view.getUint32(at + 12), limits);
    } else if (type === 0x49484452) {
      break;
    } else if ([0x6163544c, 0x6663544c, 0x66644154].includes(type)) {
      throw new LocalArtworkError("type"); // acTL, fcTL, fdAT (APNG)
    } else if (type === 0x49444154) {
      imageData ||= length > 0; // IDAT
    } else if (type === 0x49454e44) { // IEND
      if (length === 0 && end === view.byteLength && dimensions && imageData) return dimensions;
      break;
    }
    at = end;
  }
  throw new LocalArtworkError("corrupt");
}

function sniffJpeg(bytes: Uint8Array, view: DataView, limits: ArtworkLimits) {
  let at = 2;
  let inScan = false;
  let sawScan = false;
  let dimensions: ReturnType<typeof checkedDimensions> | undefined;
  while (at < bytes.length) {
    if (inScan) {
      // In entropy data FF00 is an escaped byte and FFD0–FFD7 are restart markers.
      while (at < bytes.length && bytes[at] !== 0xff) at++;
    }
    if (bytes[at++] !== 0xff) break;
    while (bytes[at] === 0xff) at++;
    const marker = bytes[at++];
    if (marker === undefined) break;
    if (inScan && (marker === 0 || (marker >= 0xd0 && marker <= 0xd7))) continue;
    inScan = false;
    if (marker === 0xd9) {
      if (sawScan && dimensions && at === bytes.length) return dimensions;
      break;
    }
    if (at + 2 > bytes.length) break;
    const length = view.getUint16(at);
    const end = at + length;
    if (length < 2 || end > bytes.length) break;
    if (marker === 0xc0 || marker === 0xc1 || marker === 0xc2) {
      if (dimensions || length < 8) break;
      const components = bytes[at + 7];
      if (bytes[at + 2] !== 8 || (components !== 1 && components !== 3)) throw new LocalArtworkError("type");
      if (length !== 8 + 3 * components) break;
      dimensions = checkedDimensions(view.getUint16(at + 5), view.getUint16(at + 3), limits);
    } else if (marker === 0xda) {
      if (!dimensions) break;
      inScan = true;
      sawScan = true;
    } else if (![0xc4, 0xdb, 0xdd, 0xfe].includes(marker) && (marker < 0xe0 || marker > 0xef)) {
      throw new LocalArtworkError("type");
    }
    at = end;
  }
  throw new LocalArtworkError("corrupt");
}

export function inspectArtwork(bytes: ArrayBuffer, declaredMime: string, limits: ArtworkLimits = standardArtworkLimits) {
  if (!bytes.byteLength || bytes.byteLength > limits.maxBytes) throw new LocalArtworkError("size");
  const raw = new Uint8Array(bytes);
  const view = new DataView(bytes);
  const mime: Mime | null = pngHeader.every((byte, index) => raw[index] === byte) ? "image/png" :
    (raw[0] === 0xff && raw[1] === 0xd8) ? "image/jpeg" : null;
  if (!mime || (declaredMime && mime !== declaredMime)) throw new LocalArtworkError("type");
  return { mime, ...(mime === "image/png" ? sniffPng(view, limits) : sniffJpeg(raw, view, limits)) };
}

export function paletteFromPixels(rgba: Uint8ClampedArray): ArtworkMetadata["palette"] {
  type Bin = { key: number; weight: number; red: number; green: number; blue: number };
  const bins = new Map<number, Bin>();
  let totalWeight = 0;
  for (let i = 0; i + 3 < rgba.length; i += 4) {
    const red = rgba[i] ?? 0, green = rgba[i + 1] ?? 0, blue = rgba[i + 2] ?? 0, weight = rgba[i + 3] ?? 0;
    if (weight === 0) continue;
    const key = ((red >> 4) << 8) | ((green >> 4) << 4) | (blue >> 4);
    let bin = bins.get(key);
    if (!bin) {
      bin = { key, weight: 0, red: 0, green: 0, blue: 0 };
      bins.set(key, bin);
    }
    bin.weight += weight;
    bin.red += red * weight; bin.green += green * weight; bin.blue += blue * weight;
    totalWeight += weight;
  }
  const best = [...bins.values()].sort((a, b) => b.weight - a.weight || a.key - b.key);
  const hexByte = (number: number) => Math.round(number).toString(16).padStart(2, "0").toUpperCase();
  return best.slice(0, 5).map(bin => ({
    hex: "#" + [bin.red, bin.green, bin.blue].map(sum => hexByte(sum / bin.weight)).join(""),
    percent: bin.weight * 100 / totalWeight,
  }));
}
