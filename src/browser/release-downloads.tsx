"use client";

import { buildReleaseDownload, releaseJsonSchemaVersion, type ReleaseDownloadFormat } from "@/services/release-export";

type ReceiptFormat =
  | { format: "txt" | "markdown"; schemaVersion: null }
  | { format: "json"; schemaVersion: typeof releaseJsonSchemaVersion };

export type ReleaseDownloadReceipt = Readonly<ReceiptFormat & {
  filename: string;
  byteLength: number;
}>;

export function downloadApprovedRelease(
  persistedDraft: unknown,
  expectedRevision: string,
  format: ReleaseDownloadFormat,
): ReleaseDownloadReceipt | null {
  const file = buildReleaseDownload(persistedDraft, expectedRevision, format);
  if (!file) return null;

  const link = document.createElement("a");
  const blob = new Blob([file.content], { type: file.mimeType });
  const url = URL.createObjectURL(blob);
  try {
    link.hidden = true;
    link.href = url;
    link.download = file.filename;
    document.body.append(link);
    link.click();
  } finally {
    link.remove();
    // Let the browser resolve the download before releasing its local URL.
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
  const identity: ReceiptFormat = format === "json"
    ? { format, schemaVersion: releaseJsonSchemaVersion }
    : { format, schemaVersion: null };
  return { ...identity, filename: file.filename, byteLength: blob.size };
}

export const downloadLabels: Record<ReleaseDownloadFormat, string> = {
  txt: "TXT", markdown: "Markdown", json: "JSON",
};

// A link click requests a browser download. It proves neither a saved file nor
// platform acceptance. No revision IDs or context travel in this notice.
export function describeReleaseDownload(receipt: ReleaseDownloadReceipt, from: "saved-browser" | "current-tab") {
  const format = receipt.schemaVersion === null
    ? downloadLabels[receipt.format]
    : `JSON schema v${receipt.schemaVersion}`;
  const unit = receipt.byteLength === 1 ? "byte" : "bytes";
  const source = from === "saved-browser" ? "this browser’s saved approval" : "this tab’s approved revision";
  return `Download requested: ${receipt.filename} (${format}, ${receipt.byteLength} ${unit}). Used ${source}.`;
}

export function ReleaseDownloads({ disabled, onDownload, formats = ["txt", "markdown"] }: {
  formats?: readonly ReleaseDownloadFormat[];
  disabled: boolean;
  onDownload: (format: ReleaseDownloadFormat) => void;
}) {
  return formats.map(format => (
    <button key={format} type="button" disabled={disabled} onClick={() => onDownload(format)}>
      Download {downloadLabels[format]}
    </button>
  ));
}
