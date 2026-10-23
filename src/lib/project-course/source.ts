import type { ProjectSource } from '../execution/types';

// The cumulative course keeps one editable core; execution budgets are separate.
export const projectSourceLimits = { files: 96, codeBytes: 200_000, pathChars: 240 } as const;
// Source controls can require six JSON characters per UTF-8 byte. Paths/identity
// are ASCII by the reader below; include their keys and the surrounding object.
export const projectSourceJsonBytes = projectSourceLimits.codeBytes * 6 + projectSourceLimits.files * (projectSourceLimits.pathChars + 6) + 512;
export const projectPairRequestBytes = projectSourceJsonBytes * 2 + 1024;

export class ProjectSourceError extends Error {}
export class ProjectSourceLimitError extends ProjectSourceError {}

export function readProjectSource(value: unknown): ProjectSource {
  if (!value || typeof value !== 'object') throw new ProjectSourceError('工程格式无效');
  const project = value as ProjectSource;
  if (typeof project.id !== 'string' || !/^[a-zA-Z0-9-]{1,80}$/.test(project.id) || typeof project.version !== 'string' || !/^[a-zA-Z0-9._-]{1,80}$/.test(project.version) || !project.files || typeof project.files !== 'object' || Array.isArray(project.files)) throw new ProjectSourceError('工程身份或文件集合无效');
  const entries = Object.entries(project.files);
  if (typeof project.entry !== 'string' || !entries.length || entries.length > projectSourceLimits.files || !Object.hasOwn(project.files, project.entry)) throw new ProjectSourceError('工程入口或文件数无效');
  let size = 0;
  const spellings = new Map<string, string>();
  for (const [path, code] of entries) {
    if (!/^(?:[a-zA-Z0-9_-]+\/)*[a-zA-Z0-9_.-]+\.ts$/.test(path) || path.endsWith('.d.ts') || path.length > projectSourceLimits.pathChars || typeof code !== 'string') throw new ProjectSourceError('工程文件路径或内容无效');
    // Directory aliases also collapse on case-insensitive filesystems.
    let prefix = '';
    for (const part of path.split('/')) {
      prefix = prefix ? `${prefix}/${part}` : part;
      const key = prefix.toLowerCase(), previous = spellings.get(key);
      if (previous !== undefined && previous !== prefix) throw new ProjectSourceError(`工程路径大小写冲突：${previous} 与 ${prefix}。请使用不同名称。`);
      spellings.set(key, prefix);
    }
    // Every accepted source path must also fit the exported USTAR archive.
    const archivePath = `project/${path}`;
    if (archivePath.length > 100 && archivePath.length - archivePath.lastIndexOf('/', 155) - 1 > 100) throw new ProjectSourceError('工程文件路径过长');
    size += new TextEncoder().encode(code).length;
    if (size > projectSourceLimits.codeBytes) throw new ProjectSourceLimitError(`工程代码超过 ${projectSourceLimits.codeBytes / 1000} KB`);
  }
  return { id: project.id, version: project.version, entry: project.entry, files: Object.fromEntries(entries) };
}

