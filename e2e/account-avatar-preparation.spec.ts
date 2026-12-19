import { expect, test } from "@playwright/test";
import { build } from "vite";

const origin = "https://aftercut-avatar-test.invalid";

test("avatar preparation crops synthetic PNG and JPEG locally and rejects unsupported inputs", async ({ page, context }) => {
  test.setTimeout(60_000);
  const root = process.cwd();
  const entry = root + "/.avatar-preparation-test/entry.ts";
  const built = await build({
    root, configFile: false, publicDir: false, logLevel: "error",
    resolve: { alias: { "@": root + "/src" } },
    plugins: [{
      name: "isolated-avatar-proof",
      resolveId(id) { if (id === "avatar-test-entry") return entry; },
      load(id) {
        if (id === entry) return `
          import { prepareAccountAvatar } from "@/browser/prepare-account-avatar";
          window.prepareAvatarFixture = prepareAccountAvatar;
        `;
      },
    }],
    build: { write: false, minify: false, rolldownOptions: {
      input: "avatar-test-entry", output: { entryFileNames: "avatar-fixture.js" },
    } },
  });
  if (!("output" in built)) throw new Error("Expected one in-memory avatar fixture bundle.");
  const output = built.output.find(row => row.type === "chunk" && row.isEntry);
  if (!output || output.type !== "chunk") throw new Error("Avatar fixture was not bundled.");
  const denied: string[] = [];
  await context.route("**/*", route => {
    const url = new URL(route.request().url());
    if (route.request().method() === "GET" && url.origin === origin) {
      if (url.pathname === "/") return route.fulfill({
        contentType: "text/html",
        headers: { "Content-Security-Policy": "default-src 'none'; script-src 'self'; img-src blob: data:" },
        body: '<!doctype html><meta charset="utf-8"><title>Avatar normalizer fixture</title><script type="module" src="/avatar-fixture.js"></script>',
      });
      if (url.pathname === "/avatar-fixture.js") return route.fulfill({
        contentType: "text/javascript", body: output.code,
      });
    }
    denied.push(url.protocol + " " + url.pathname);
    return route.abort();
  });

  await page.goto(origin);
  type Prepare = typeof import("@/browser/prepare-account-avatar").prepareAccountAvatar;
  await page.waitForFunction(() => "prepareAvatarFixture" in window);
  const result = await page.evaluate(async () => {
    const prepare = (window as unknown as { prepareAvatarFixture: Prepare }).prepareAvatarFixture;
    const metadataCanary = "Synthetic avatar source comment only";
    const encoder = new TextEncoder();
    const pngType = "image/png", jpegType = "image/jpeg";
    async function picture(type: string, width: number, height: number) {
      const canvas = document.createElement("canvas");
      canvas.width = width; canvas.height = height;
      const ctx = canvas.getContext("2d");
      if (!ctx) throw new Error("Canvas fixture is unavailable.");
      ctx.fillStyle = "#c22222"; ctx.fillRect(0, 0, width, height);
      ctx.fillStyle = "#1cae46"; ctx.fillRect(width / 4, 0, width / 4, height);
      ctx.fillStyle = "#1856cd"; ctx.fillRect(width / 2, 0, width / 4, height);
      const blob = await new Promise<Blob | null>(resolve => canvas.toBlob(resolve, type, .96));
      if (!blob || blob.type !== type) throw new Error("Could not create the requested fixture format.");
      return new Uint8Array(await blob.arrayBuffer());
    }
    function textChunk() {
      const type = encoder.encode("tEXt");
      const payload = encoder.encode("Comment\0" + metadataCanary);
      const bytes = new Uint8Array(payload.length + 12);
      const view = new DataView(bytes.buffer);
      view.setUint32(0, payload.length);
      bytes.set(type, 4); bytes.set(payload, 8);
      let crc = -1;
      for (const value of bytes.subarray(4, 8 + payload.length)) {
        crc ^= value;
        for (let i = 0; i < 8; i++) crc = (crc >>> 1) ^ (crc & 1 ? 0xedb88320 : 0);
      }
      view.setUint32(8 + payload.length, ~crc >>> 0);
      return bytes;
    }
    function jpegComment() {
      const payload = encoder.encode(metadataCanary);
      return new Uint8Array([0xff, 0xfe, 0, payload.length + 2, ...payload]);
    }
    async function inspect(output: Awaited<ReturnType<Prepare>>) {
      const bytes = new Uint8Array(await output.blob.arrayBuffer());
      const pngChunks: string[] = [];
      const view = new DataView(bytes.buffer);
      const decoder = new TextDecoder("latin1");
      for (let offset = 8; offset + 12 <= bytes.length;) {
        const length = view.getUint32(offset);
        if (offset + 12 + length > bytes.length) throw new Error("Output PNG chunk overruns file.");
        pngChunks.push(decoder.decode(bytes.subarray(offset + 4, offset + 8)));
        offset += 12 + length;
      }
      const image = await createImageBitmap(output.blob);
      const canvas = document.createElement("canvas");
      canvas.width = image.width; canvas.height = image.height;
      const ctx = canvas.getContext("2d");
      if (!ctx) throw new Error("No output inspection canvas.");
      ctx.drawImage(image, 0, 0);
      const y = Math.floor(image.height / 2);
      const samples = [Math.floor(image.width / 8), Math.floor(image.width * 7 / 8)]
        .map(x => Array.from(ctx.getImageData(x, y, 1, 1).data));
      image.close();
      const encoded = decoder.decode(bytes);
      return {
        mime: output.blob.type, size: output.blob.size, metadata: output.metadata, isFile: output.blob instanceof File,
        pngChunks, leakedSource: encoded.includes(metadataCanary) || encoded.includes("synthetic-source-name"), samples,
      };
    }
    async function reject(blob: Blob) {
      try { await prepare(blob); return "accepted"; }
      catch (error) { return error instanceof Error && "code" in error ? error.code : "unexpected"; }
    }
    const png = await picture(pngType, 768, 384);
    const jpeg = await picture(jpegType, 48, 24);
    const sourcePng = new File([png.slice(0, 33), textChunk(), png.slice(33)], "synthetic-source-name.png", { type: pngType });
    const sourceJpeg = new File([jpeg.slice(0, 2), jpegComment(), jpeg.slice(2)], "synthetic-source-name.jpg", { type: jpegType });
    const normalized = await prepare(sourcePng);
    const repeated = await prepare(sourcePng);
    const left = new Uint8Array(await normalized.blob.arrayBuffer());
    const right = new Uint8Array(await repeated.blob.arrayBuffer());
    const oversizedDimensions = await picture(pngType, 2200, 2000);
    return {
      png: await inspect(normalized),
      jpeg: await inspect(await prepare(sourceJpeg)),
      sameNormalizedBytes: left.length === right.length && left.every((byte, index) => byte === right[index]),
      oversizedDimensionsBytes: oversizedDimensions.length,
      rejected: await Promise.all([
        reject(new Blob([png], { type: "image/webp" })),
        reject(new Blob([png], { type: jpegType })),
        reject(new Blob([png])),
        reject(new Blob([new Uint8Array(2 * 1024 * 1024 + 1)], { type: pngType })),
        reject(new Blob([oversizedDimensions], { type: pngType })),
      ]),
    };
  });

  for (const [output, length] of [[result.png, 256], [result.jpeg, 24]] as const) {
    expect(output.mime).toBe("image/png");
    expect(output.size).toBeGreaterThan(0);
    expect(output.size).toBeLessThanOrEqual(300 * 1024);
    expect(output.metadata).toEqual({ mime: "image/png", bytes: output.size, width: length, height: length });
    expect(output.isFile).toBe(false);
    expect(output.leakedSource).toBe(false);
    expect(output.pngChunks[0]).toBe("IHDR");
    expect(output.pngChunks.at(-1)).toBe("IEND");
    expect(output.pngChunks.filter(chunk => ["tEXt", "zTXt", "iTXt", "eXIf"].includes(chunk))).toEqual([]);
    for (const [actual, expected] of output.samples.map((sample, i) => [sample, i === 0 ? [28, 174, 70, 255] : [24, 86, 205, 255]])) {
      for (let channel = 0; channel < 4; channel++) expect(Math.abs(actual![channel]! - expected![channel]!)).toBeLessThanOrEqual(8);
    }
  }
  expect(result.sameNormalizedBytes).toBe(true);
  expect(result.oversizedDimensionsBytes).toBeLessThan(2 * 1024 * 1024);
  expect(result.rejected).toEqual(["type", "type", "type", "size", "dimensions"]);
  expect(denied).toEqual([]);
});
