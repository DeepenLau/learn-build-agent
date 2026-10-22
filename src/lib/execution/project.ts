import ts from 'typescript';
import type { ProjectSource } from './types';

export function compileProject(project: ProjectSource) {
  if (!project.id || !project.version || !project.files || typeof project.files !== 'object' || Array.isArray(project.files)) throw new Error('工程需要身份、版本和文件集合');
  const paths = Object.keys(project.files);
  if (!paths.length || paths.length > 64) throw new Error('工程文件数需要在 1～64 之间');
  const modules = new Map<string, string>();
  for (const path of paths) {
    if (!/^(?:[a-zA-Z0-9_-]+\/)*[a-zA-Z0-9_.-]+\.ts$/.test(path) || path.endsWith('.d.ts')) throw new Error(`无效工程路径：${path}`);
    const code = project.files[path];
    if (typeof code !== 'string') throw new Error(`文件内容必须是文本：${path}`);
    const compiled = ts.transpileModule(code, { fileName: path, compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ESNext, sourceMap: true, inlineSources: true }, reportDiagnostics: true });
    const error = compiled.diagnostics?.find(item => item.category === ts.DiagnosticCategory.Error);
    if (error) throw new Error(`${path}：${ts.flattenDiagnosticMessageText(error.messageText, '\n')}`);
    modules.set(path, compiled.outputText);
  }
  if (!modules.has(project.entry)) throw new Error('工程入口不在文件集合中');
  function resolve(base: string, imported: string) {
    if (imported === 'zod') return imported;
    if (!imported.startsWith('./') && !imported.startsWith('../')) throw new Error(`未开放依赖：${imported}`);
    const parts = base.split('/').slice(0, -1);
    for (const part of imported.split('/')) {
      if (part === '.') continue;
      if (part === '..') { if (!parts.length) throw new Error('导入不能超出工程目录'); parts.pop(); }
      else if (!/^[a-zA-Z0-9_.-]+$/.test(part)) throw new Error('导入路径无效');
      else parts.push(part);
    }
    const path = parts.join('/');
    const resolved = [path, path.replace(/\.js$/, '.ts'), `${path}.ts`, `${path}/index.ts`].find(name => modules.has(name));
    if (!resolved) throw new Error(`工程内没有模块：${imported}`);
    return resolved;
  }
  function load(path: string) {
    if (path === 'zod') return 'export const z = globalThis.__projectZod; export default z;';
    const code = modules.get(path);
    if (code === undefined) throw new Error('模块不在工程中');
    return code;
  }
  return { resolve, load };
}
