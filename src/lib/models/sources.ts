import 'server-only';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';

export interface ModelSource { path: string; title: string; code: string }
export async function getModelSources(): Promise<ModelSource[]> {
  'use cache';
  const files = [
    { path: 'src/lib/models/gateway.ts', title: 'SDK 请求、终结与脱敏' },
    { path: 'src/lib/models/client.ts', title: '宿主请求预算与响应读取' },
    { path: 'src/lib/models/validation.ts', title: '允许的请求与上下文' },
  ];
  return Promise.all(files.map(async file => ({ ...file, code: await readFile(join(process.cwd(), 'src/lib/models', file.path.split('/').at(-1)!), 'utf8') })));
}
