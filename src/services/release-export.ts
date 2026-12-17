import { approvedPublicKit, serializePublicKit, type PublicKit } from "@/services/editorial-kit";

export type ReleaseDownloadFormat = "txt" | "markdown";

export type ReleaseDownload = Readonly<{
  filename: string;
  mimeType: "text/plain;charset=utf-8" | "text/markdown;charset=utf-8";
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

function markdownKit(kit: PublicKit): string {
  return [
    "# " + markdownText(kit.title),
    markdownText(kit.description),
    kit.hashtags.length ? "## Hashtags\n" + kit.hashtags.map(value => "- " + markdownText(value)).join("\n") : "",
    kit.tags.length ? "## YouTube tags\n" + kit.tags.map(value => "- " + markdownText(value)).join("\n") : "",
  ].filter(Boolean).join("\n\n");
}

function releaseFilename(title: string, extension: "txt" | "md"): string {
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
  if (format !== "txt" && format !== "markdown") return null;
  const kit = approvedPublicKit(draft, currentRevision);
  if (!kit) return null;

  if (format === "txt") {
    // Preserve plain text while neutralizing HTML-like syntax in copied files.
    const text = normalizedText(serializePublicKit(kit)).replace(/<(?=[a-z!?/])/giu, "&lt;");
    return {
      filename: releaseFilename(kit.title, "txt"),
      mimeType: "text/plain;charset=utf-8",
      content: text.trimEnd() + "\n",
    };
  }

  return {
    filename: releaseFilename(kit.title, "md"),
    mimeType: "text/markdown;charset=utf-8",
    content: markdownKit(kit).trimEnd() + "\n",
  };
}
