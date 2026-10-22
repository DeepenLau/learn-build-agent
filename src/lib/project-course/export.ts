import { readProjectSource } from './source';
import { exportAssets } from './generated/export-assets';


export async function createProjectArchive(value: unknown, baselineValue:unknown=value): Promise<Buffer> {
  const project = readProjectSource(value),baseline=readProjectSource(baselineValue);
  const manifest = { id: project.id, version: project.version, entry: project.entry, files: Object.keys(project.files) };
  const files = { ...exportAssets, 'base.json':JSON.stringify({id:baseline.id,version:baseline.version,entry:baseline.entry,files:Object.keys(baseline.files)},null,2),...Object.fromEntries(Object.entries(baseline.files).map(([path,code])=>[`base/${path}`,code])), 'project.json': JSON.stringify(manifest, null, 2), ...Object.fromEntries(Object.entries(project.files).map(([path, code]) => [`project/${path}`, code])) };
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
