import type { ProjectSource } from '../execution/types';

export class ProjectSourceError extends Error {}
export class ProjectSourceLimitError extends ProjectSourceError {}

export function readProjectSource(value: unknown): ProjectSource {
  if (!value || typeof value !== 'object') throw new ProjectSourceError('工程格式无效');
  const project = value as ProjectSource;
  if (typeof project.id !== 'string' || !/^[a-zA-Z0-9-]{1,80}$/.test(project.id) || typeof project.version !== 'string' || !/^[a-zA-Z0-9._-]{1,80}$/.test(project.version) || !project.files || typeof project.files !== 'object' || Array.isArray(project.files)) throw new ProjectSourceError('工程身份或文件集合无效');
  const entries = Object.entries(project.files);
  if (typeof project.entry !== 'string' || !entries.length || entries.length > 64 || !Object.hasOwn(project.files, project.entry)) throw new ProjectSourceError('工程入口或文件数无效');
  let size = 0;
  for (const [path, code] of entries) {
    if (!/^(?:[a-zA-Z0-9_-]+\/)*[a-zA-Z0-9_.-]+\.ts$/.test(path) || path.endsWith('.d.ts') || path.length > 240 || typeof code !== 'string') throw new ProjectSourceError('工程文件路径或内容无效');
    // Every accepted source path must also fit the exported USTAR archive.
    const archivePath = `project/${path}`;
    if (archivePath.length > 100 && archivePath.length - archivePath.lastIndexOf('/', 155) - 1 > 100) throw new ProjectSourceError('工程文件路径过长');
    size += new TextEncoder().encode(code).length;
    if (size > 100_000) throw new ProjectSourceLimitError('工程代码超过 100 KB');
  }
  return { id: project.id, version: project.version, entry: project.entry, files: Object.fromEntries(entries) };
}

