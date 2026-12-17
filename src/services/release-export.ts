import { approvedPublicKit, type PublicKit } from "@/services/editorial-kit";

export type ReleaseDownloadFormat = "txt" | "markdown" | "json";
export const releaseJsonSchemaVersion = 1 as const;

export type ReleaseDownload = Readonly<{
  filename: string;
  mimeType: "text/plain;charset=utf-8" | "text/markdown;charset=utf-8" | "application/json";
  content: string;
}>;

const markdownPunctuation = "\\`*_{}[]()#+.!|~=$:-";

function normalizedText(value: string): string {
  let out = "";
  for (const character of value.replace(/\r\n?/gu, "\n")) {
    const code = character.charCodeAt(0);
    if ((code >= 32 && code !== 127) || character === "\n" || character === "\t") {
      out += character;
    }
  }
  return out;
}

function markdownText(value: string): string {
  let out = "";
  for (const character of normalizedText(value)) {
    if (character === "&") out += "&amp;";
    else if (character === "<") out += "&lt;";
    else if (character === ">") out += "&gt;";
    else if (markdownPunctuation.includes(character)) out += "\\" + character;
    else out += character;
  }
  return out;
}

function plainText(value: string): string {
  // Preserve text while neutralizing HTML-like syntax in plain files.
  return normalizedText(value).replace(/<(?=[a-z!?/])/giu, "&lt;");
}

function documentText(kit: PublicKit, format: "txt" | "markdown"): string {
  const markdown = format === "markdown";
  const encode = markdown ? markdownText : plainText;

  function section(label: string, values: readonly string[]) {
    if (values.length === 0) return "";
    const heading = markdown ? "## " + label : label + ":";
    // Keep one approved value per line: commas can be part of a video tag.
    return heading + "\n" + values.map(value => (markdown ? "- " : "") + encode(value)).join("\n");
  }

  return [
    (markdown ? "# " : "") + encode(kit.title),
    encode(kit.description),
    section("Hashtags", kit.hashtags),
    section("YouTube tags", kit.tags),
  ].filter(Boolean).join("\n\n").trimEnd() + "\n";
}

function releaseFilename(title: string, extension: "txt" | "md" | "json"): string {
  const slug = title.normalize("NFKD").toLowerCase().replace(/\p{M}+/gu, "")
    .replace(/[^a-z0-9]+/gu, "-").replace(/^-+|-+$/gu, "")
    .slice(0, 64).replace(/-+$/u, "");
  return "aftercut-" + (slug || "release") + "." + extension;
}

/**
 * Pure serialization: no download side effect or network request. The trusted
 * workspace supplies the current editor revision, not a request-supplied value.
 * AC-013 excludes private source fields before any document text is assembled.
 */
export function buildReleaseDownload(
  draft: unknown,
  currentRevision: string,
  format: unknown,
): ReleaseDownload | null {
  if (format !== "txt" && format !== "markdown" && format !== "json") return null;
  const kit = approvedPublicKit(draft, currentRevision);
  if (!kit) return null;

  if (format === "json") {
    // Pin the public v1 shape even if the Passport later gains more fields.
    const { title, description, hashtags, tags } = kit;
    return {
      filename: releaseFilename(title, "json"),
      mimeType: "application/json",
      content: JSON.stringify({ schemaVersion: releaseJsonSchemaVersion, title, description, hashtags, tags }, null, 2) + "\n",
    };
  }

  return {
    filename: releaseFilename(kit.title, format === "txt" ? "txt" : "md"),
    mimeType: format === "txt" ? "text/plain;charset=utf-8" : "text/markdown;charset=utf-8",
    content: documentText(kit, format),
  };
}
