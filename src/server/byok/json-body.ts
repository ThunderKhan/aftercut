import "server-only";

export async function readBoundedJson(
  source: Request | Response,
  maxBytes: number,
  signal: AbortSignal,
): Promise<unknown> {
  const mime = source.headers.get("content-type")?.split(";")[0]?.trim().toLowerCase();
  const declared = source.headers.get("content-length");
  if (!source.body || mime !== "application/json" ||
      (declared !== null && (!/^[0-9]+$/u.test(declared) || Number(declared) > maxBytes))) {
    void source.body?.cancel().catch(() => {});
    return null;
  }

  const bytes = new Uint8Array(maxBytes);
  const reader = source.body.getReader();
  let length = 0;
  const cancel = () => { void reader.cancel().catch(() => {}); };
  signal.addEventListener("abort", cancel, { once: true });
  try {
    for (;;) {
      if (signal.aborted) return null;
      const { done, value } = await reader.read();
      if (done) break;
      if (length + value.byteLength > bytes.byteLength) {
        cancel();
        return null;
      }
      bytes.set(value, length);
      length += value.byteLength;
    }
    if (signal.aborted) return null;
    return JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(bytes.subarray(0, length)));
  } catch {
    return null;
  } finally {
    signal.removeEventListener("abort", cancel);
    reader.releaseLock();
  }
}
