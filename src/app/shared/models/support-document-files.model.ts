export const PREVIEWABLE_DOCUMENT_MIME_BY_EXTENSION: Readonly<
  Record<string, string>
> = {
  pdf: 'application/pdf',
  png: 'image/png',
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
};

export const ALLOWED_PREVIEW_MIME_TYPES: ReadonlySet<string> = new Set(
  Object.values(PREVIEWABLE_DOCUMENT_MIME_BY_EXTENSION),
);

const BYTES_PER_KB = 1024;
const BYTES_PER_MB = BYTES_PER_KB * BYTES_PER_KB;
const UNKNOWN_FILE_SIZE_LABEL = '—';

export function normalizeFileExtension(
  extension: string | null | undefined,
): string {
  return (extension ?? '').trim().toLowerCase().replace(/^\./, '');
}

export function expectedPreviewMimeType(
  extension: string | null | undefined,
): string | null {
  const normalized = normalizeFileExtension(extension);
  return PREVIEWABLE_DOCUMENT_MIME_BY_EXTENSION[normalized] ?? null;
}

export function canPreviewSupportDocument(
  extension: string | null | undefined,
): boolean {
  return expectedPreviewMimeType(extension) !== null;
}

export function formatSupportDocumentSize(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes < 0) {
    return UNKNOWN_FILE_SIZE_LABEL;
  }
  if (bytes < BYTES_PER_KB) {
    return `${bytes} B`;
  }
  if (bytes < BYTES_PER_MB) {
    return `${(bytes / BYTES_PER_KB).toFixed(1)} KB`;
  }
  return `${(bytes / BYTES_PER_MB).toFixed(1)} MB`;
}

export function triggerBrowserFileDownload(
  url: string,
  fileName: string,
): void {
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = fileName;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
}
