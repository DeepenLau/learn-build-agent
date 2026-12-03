import type { ProjectDraft } from './drafts';

export interface ZipEntryInput {
  name: string;
  content: string | Uint8Array;
  modifiedAt?: Date;
}

export interface LegacyProjectZipManifest {
  schema: 1;
  source: 'legacy-personal-project';
  exportedAt: string;
  revision: number;
  projectId: string;
  projectVersion: string;
  entry: string;
  updatedAt: string;
  checkpointCount: number;
  base: {
    lessonId: string;
    stage: string;
    kind: 'starter' | 'reference';
    version: string;
  };
  files: string[];
}

export interface LegacyProjectZipResult {
  filename: string;
  bytes: Uint8Array;
  manifest: LegacyProjectZipManifest;
}

const crcTable = (() => {
  const table = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) {
      c = (c & 1) !== 0 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
    table[n] = c >>> 0;
  }
  return table;
})();

function crc32(bytes: Uint8Array): number {
  let crc = 0xffffffff;
  for (let i = 0; i < bytes.length; i++) {
    crc = crcTable[(crc ^ bytes[i]) & 0xff] ^ (crc >>> 8);
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function toDosDateTime(date: Date): { dosTime: number; dosDate: number } {
  const year = Math.max(1980, Math.min(2107, date.getUTCFullYear()));
  const month = date.getUTCMonth() + 1;
  const day = date.getUTCDate();
  const hours = date.getUTCHours();
  const minutes = date.getUTCMinutes();
  const seconds = Math.floor(date.getUTCSeconds() / 2);

  const dosTime = (hours << 11) | (minutes << 5) | seconds;
  const dosDate = ((year - 1980) << 9) | (month << 5) | day;
  return { dosTime, dosDate };
}

function sanitizeZipPath(rawName: string): string {
  const normalized = rawName.replaceAll('\\', '/').replace(/^\.\//, '');
  if (!normalized || normalized.startsWith('/') || normalized.endsWith('/')) {
    throw new Error(`无效归档路径：${rawName}`);
  }
  const segments = normalized.split('/');
  if (segments.some(segment => !segment || segment === '.' || segment === '..')) {
    throw new Error(`归档路径包含非法片段：${rawName}`);
  }
  return normalized;
}

/**
 * Zero-dependency standard PKZIP archive builder (Store method 0, CRC-32, UTF-8 names).
 * Produces a valid .zip byte stream that any standard unzipper can verify and extract.
 */
export function createPkzipArchive(entries: readonly ZipEntryInput[]): Uint8Array {
  const encoder = new TextEncoder();
  const seenNames = new Set<string>();

  const prepared = entries.map(entry => {
    const name = sanitizeZipPath(entry.name);
    if (seenNames.has(name)) {
      throw new Error(`归档包含重复路径：${name}`);
    }
    seenNames.add(name);
    const nameBytes = encoder.encode(name);
    const dataBytes =
      typeof entry.content === 'string' ? encoder.encode(entry.content) : entry.content;
    const checksum = crc32(dataBytes);
    const { dosTime, dosDate } = toDosDateTime(entry.modifiedAt ?? new Date());
    return { nameBytes, dataBytes, checksum, dosTime, dosDate };
  });

  const localParts: Uint8Array[] = [];
  const centralParts: Uint8Array[] = [];
  let offset = 0;

  // UTF-8 filename flag (General purpose bit 11).
  const UTF8_FLAG = 0x0800;

  for (const item of prepared) {
    const localHeader = new Uint8Array(30 + item.nameBytes.length);
    const localView = new DataView(localHeader.buffer);
    localView.setUint32(0, 0x04034b50, true); // Local file header signature
    localView.setUint16(4, 20, true); // Version needed to extract (2.0)
    localView.setUint16(6, UTF8_FLAG, true);
    localView.setUint16(8, 0, true); // Compression method: 0 (store)
    localView.setUint16(10, item.dosTime, true);
    localView.setUint16(12, item.dosDate, true);
    localView.setUint32(14, item.checksum, true);
    localView.setUint32(18, item.dataBytes.length, true); // Compressed size
    localView.setUint32(22, item.dataBytes.length, true); // Uncompressed size
    localView.setUint16(26, item.nameBytes.length, true);
    localView.setUint16(28, 0, true); // Extra field length
    localHeader.set(item.nameBytes, 30);

    const centralHeader = new Uint8Array(46 + item.nameBytes.length);
    const centralView = new DataView(centralHeader.buffer);
    centralView.setUint32(0, 0x02014b50, true); // Central directory file header signature
    centralView.setUint16(4, 20, true); // Version made by
    centralView.setUint16(6, 20, true); // Version needed to extract
    centralView.setUint16(8, UTF8_FLAG, true);
    centralView.setUint16(10, 0, true); // Compression method: 0 (store)
    centralView.setUint16(12, item.dosTime, true);
    centralView.setUint16(14, item.dosDate, true);
    centralView.setUint32(16, item.checksum, true);
    centralView.setUint32(20, item.dataBytes.length, true);
    centralView.setUint32(24, item.dataBytes.length, true);
    centralView.setUint16(28, item.nameBytes.length, true);
    centralView.setUint16(30, 0, true); // Extra field length
    centralView.setUint16(32, 0, true); // File comment length
    centralView.setUint16(34, 0, true); // Disk number start
    centralView.setUint16(36, 0, true); // Internal file attributes
    centralView.setUint32(38, 0, true); // External file attributes
    centralView.setUint32(42, offset, true); // Relative offset of local header
    centralHeader.set(item.nameBytes, 46);

    localParts.push(localHeader, item.dataBytes);
    centralParts.push(centralHeader);
    offset += localHeader.length + item.dataBytes.length;
  }

  const centralDirectoryOffset = offset;
  let centralDirectorySize = 0;
  for (const part of centralParts) centralDirectorySize += part.length;

  const endOfCentralDir = new Uint8Array(22);
  const eocdView = new DataView(endOfCentralDir.buffer);
  eocdView.setUint32(0, 0x06054b50, true); // EOCD signature
  eocdView.setUint16(4, 0, true); // Number of this disk
  eocdView.setUint16(6, 0, true); // Disk where central directory starts
  eocdView.setUint16(8, prepared.length, true); // Entries on this disk
  eocdView.setUint16(10, prepared.length, true); // Total entries
  eocdView.setUint32(12, centralDirectorySize, true);
  eocdView.setUint32(16, centralDirectoryOffset, true);
  eocdView.setUint16(20, 0, true); // Comment length

  const totalSize = centralDirectoryOffset + centralDirectorySize + endOfCentralDir.length;
  const archive = new Uint8Array(totalSize);
  let cursor = 0;

  for (const part of localParts) {
    archive.set(part, cursor);
    cursor += part.length;
  }
  for (const part of centralParts) {
    archive.set(part, cursor);
    cursor += part.length;
  }
  archive.set(endOfCentralDir, cursor);

  return archive;
}

export function buildLegacyProjectZip(
  draft: ProjectDraft,
  options?: { exportedAt?: string; checkpointCount?: number },
): LegacyProjectZipResult {
  const exportedAt = options?.exportedAt ?? new Date().toISOString();
  const modifiedAt = new Date(exportedAt);
  const filePaths = Object.keys(draft.project.files).sort();

  const manifest: LegacyProjectZipManifest = {
    schema: 1,
    source: 'legacy-personal-project',
    exportedAt,
    revision: draft.revision,
    projectId: draft.project.id,
    projectVersion: draft.project.version,
    entry: draft.project.entry,
    updatedAt: draft.updatedAt,
    checkpointCount: options?.checkpointCount ?? 0,
    base: {
      lessonId: draft.base.lessonId,
      stage: draft.base.stage,
      kind: draft.base.kind,
      version: draft.base.project.version,
    },
    files: filePaths,
  };

  const entries: ZipEntryInput[] = [
    ...filePaths.map(path => ({
      name: path,
      content: draft.project.files[path],
      modifiedAt,
    })),
    {
      name: 'manifest.json',
      content: `${JSON.stringify(manifest, null, 2)}\n`,
      modifiedAt,
    },
  ];

  return {
    filename: `legacy-personal-project-r${draft.revision}.zip`,
    bytes: createPkzipArchive(entries),
    manifest,
  };
}
