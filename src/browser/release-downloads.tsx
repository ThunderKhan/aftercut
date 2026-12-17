"use client";

import { buildReleaseDownload, type ReleaseDownloadFormat } from "@/services/release-export";

export function downloadApprovedRelease(
  persistedDraft: unknown,
  expectedRevision: string,
  format: ReleaseDownloadFormat,
): boolean {
  const file = buildReleaseDownload(persistedDraft, expectedRevision, format);
  if (!file) return false;

  const link = document.createElement("a");
  const url = URL.createObjectURL(new Blob([file.content], { type: file.mimeType }));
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
  return true;
}

export const downloadLabels: Record<ReleaseDownloadFormat, string> = {
  txt: "TXT", markdown: "Markdown", json: "JSON",
};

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
