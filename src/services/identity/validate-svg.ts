// Intake validation for our bounded SVG profile, not a general SVG sanitizer.
// Rejected inputs are never shipped; accepted files retain their original bytes.
const MAX_BYTES = 16_384;
const decimal = /^(?:0|[1-9]\d*)(?:\.\d+)?$/u;
const origin = /^-?(?:0|[1-9]\d*)(?:\.\d+)?$/u;
const paint = /^(?:none|#[\da-f]{6})$/iu;
const pathData = /^[Mm][MmZzLlHhVvCcSsQqTtAaEe\d.,+\- \t\r\n]*$/u;

function attributes(raw: string) {
  const result = new Map<string, string>();
  let rest = raw;
  while (rest.trim()) {
    const match = /^\s+([a-zA-Z][a-zA-Z-]*)="([^"&<>]*)"/u.exec(rest);
    if (!match) return undefined;
    const [whole, name, value] = match;
    if (!name || value === undefined || result.has(name)) return undefined;
    result.set(name, value);
    rest = rest.slice(whole.length);
  }
  return result;
}

const boundedPositive = (val: string) => decimal.test(val) && Number(val) > 0 && Number(val) <= 4096;

export function validateIdentitySvg(svg: string): { width: number; height: number } | undefined {
  if (new TextEncoder().encode(svg).length > MAX_BYTES) return undefined;
  const document = /^\s*<svg([\s\S]*?)>([\s\S]*?)<\/svg>\s*$/u.exec(svg);
  if (!document?.[1] || !document[2]) return undefined;
  const root = attributes(document[1]);
  if (!root || root.get("xmlns") !== "http://www.w3.org/2000/svg") return undefined;
  const allowedRoot = new Set(["xmlns", "viewBox", "width", "height", "fill"]);
  for (const [name, value] of root) {
    if (!allowedRoot.has(name)) return undefined;
    if (name === "fill" && !paint.test(value)) return undefined;
    if ((name === "width" || name === "height") && !boundedPositive(value)) return undefined;
  }
  const values = root.get("viewBox")?.trim().split(/\s+/u);
  if (!values || values.length !== 4) return undefined;
  const [x, y, width, height] = values;
  if (x === undefined || y === undefined || width === undefined || height === undefined ||
      !origin.test(x) || !origin.test(y) || Math.abs(Number(x)) > 4096 || Math.abs(Number(y)) > 4096 ||
      !boundedPositive(width) || !boundedPositive(height)) return undefined;

  let rest = document[2];
  let paths = 0;
  while (rest.trim()) {
    const next = /^\s*<path([^<>]*?)\/>/u.exec(rest);
    if (!next?.[1] || ++paths > 32) return undefined;
    const props = attributes(next[1]);
    if (!props) return undefined;
    for (const [name, value] of props) {
      if (name === "d" && pathData.test(value)) continue;
      if (name === "fill" && paint.test(value)) continue;
      return undefined;
    }
    if (!props.has("d")) return undefined;
    rest = rest.slice(next[0].length);
  }
  return paths ? { width: Number(width), height: Number(height) } : undefined;
}
