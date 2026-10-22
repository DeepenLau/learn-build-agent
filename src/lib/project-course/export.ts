import type { ProjectSource } from '../execution/types';
import { exportAssets } from './generated/export-assets';

function projectFiles(value: unknown): ProjectSource {
  if (!value || typeof value !== 'object') throw new Error('工程格式无效');
  const project = value as ProjectSource;
  if (typeof project.id !== 'string' || !/^[a-zA-Z0-9-]{1,80}$/.test(project.id) || typeof project.version !== 'string' || !/^[a-zA-Z0-9._-]{1,80}$/.test(project.version) || !project.files || typeof project.files !== 'object' || Array.isArray(project.files)) throw new Error('工程身份或文件集合无效');
  const entries = Object.entries(project.files);
  if (!entries.length || entries.length > 64 || !Object.hasOwn(project.files, project.entry)) throw new Error('工程入口或文件数无效');
  let size = 0;
  for (const [path, code] of entries) {
    if (!/^(?:[a-zA-Z0-9_-]+\/)*[a-zA-Z0-9_.-]+\.ts$/.test(path) || path.endsWith('.d.ts') || path.length > 240 || typeof code !== 'string') throw new Error('工程文件路径或内容无效');
    size += Buffer.byteLength(code);
    if (size > 100_000) throw new Error('工程代码超过 100 KB');
  }
  return { id: project.id, version: project.version, entry: project.entry, files: Object.fromEntries(entries) };
}

export async function createProjectArchive(value: unknown): Promise<Buffer> {
  const project = projectFiles(value);
  const manifest = { id: project.id, version: project.version, entry: project.entry, files: Object.keys(project.files) };
  const files = { ...exportAssets, 'project.json': JSON.stringify(manifest, null, 2), ...Object.fromEntries(Object.entries(project.files).map(([path, code]) => [`project/${path}`, code])) };
  const blocks: Buffer[] = [];
  for (const [path, content] of Object.entries(files)) {
    const body = Buffer.from(content), header = Buffer.alloc(512);
    let name = path, prefix = '';
    if (path.length > 100) {
      const split = path.lastIndexOf('/', 155);
      prefix = path.slice(0, split); name = path.slice(split + 1);
      if (split < 0 || name.length > 100) throw new Error('工程文件路径过长');
    }
    header.write(name, 0, 100); header.write('0000644\0', 100); header.write('0000000\0', 108); header.write('0000000\0', 116);
    header.write(body.length.toString(8).padStart(11, '0') + '\0', 124); header.write('00000000000\0', 136); header.fill(32, 148, 156); header.write('0', 156);
    header.write('ustar\0', 257); header.write('00', 263); header.write(prefix, 345, 155);
    const checksum = header.reduce((total, byte) => total + byte, 0);
    header.write(checksum.toString(8).padStart(6, '0') + '\0 ', 148);
    blocks.push(header, body, Buffer.alloc((512 - body.length % 512) % 512));
  }
  return Buffer.concat([...blocks, Buffer.alloc(1024)]);
}
