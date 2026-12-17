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

export function ReleaseDownloads({ disabled, onDownload }: {
  disabled: boolean;
  onDownload: (format: ReleaseDownloadFormat) => void;
}) {
  return (
    <>
      <button type="button" disabled={disabled} onClick={() => onDownload("txt")}>Download TXT</button>
      <button type="button" disabled={disabled} onClick={() => onDownload("markdown")}>Download Markdown</button>
    </>
  );
}
