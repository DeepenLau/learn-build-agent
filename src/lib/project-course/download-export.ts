import type { ProjectSource } from '../execution/types';

export interface ProjectExportDownloadOptions {
  baseline?: ProjectSource;
  filename?: string;
  errorMessage?: string;
  fetchImpl?: typeof fetch;
  onBlob?: (blob: Blob, filename: string) => void;
}

export function triggerBlobDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  anchor.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export async function downloadProjectExportArchive(
  project: ProjectSource,
  options: ProjectExportDownloadOptions = {},
): Promise<string> {
  const {
    baseline,
    filename = 'my-business-assistant.tar',
    errorMessage = '工程导出失败，请稍后重试。',
    fetchImpl = fetch,
    onBlob = triggerBlobDownload,
  } = options;

  const payload = baseline
    ? {
        id: project.id,
        version: project.version,
        entry: project.entry,
        files: project.files,
        baseline,
      }
    : {
        id: project.id,
        version: project.version,
        entry: project.entry,
        files: project.files,
      };

  const response = await fetchImpl('/api/project-export', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(payload),
  });

  if (!response.ok) {
    throw new Error(errorMessage);
  }

  const blob = await response.blob();
  onBlob(blob, filename);
  return filename;
}
