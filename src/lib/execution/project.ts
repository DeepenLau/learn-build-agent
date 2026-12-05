import ts from 'typescript';
import { readProjectSource } from '../project-course/source';
import { TraceMap, originalPositionFor } from '@jridgewell/trace-mapping';
import type { ProjectSource, SourceLocation } from './types';

export class ProjectCompileError extends Error {
  constructor(message: string, public source: SourceLocation) { super(message); }
}

export function compileProject(project: ProjectSource, options: { presetZod?: boolean } = {}) {
  project = readProjectSource(project);
  const paths = Object.keys(project.files);
  const modules = new Map<string, string>();
  const mappings = new Map<string, TraceMap>();
  for (const path of paths) {
    const code = project.files[path];
    const nul = code.indexOf('\0');
    if (nul >= 0) {
      const file = ts.createSourceFile(path, code, ts.ScriptTarget.ES2022, true);
      const location = file.getLineAndCharacterOfPosition(nul);
      throw new ProjectCompileError('不支持字面 NUL 字符，请在字符串中使用 \\0 或 \\u0000 转义写法。', { file: path, line: location.line + 1, column: location.character + 1 });
    }
    const compiled = ts.transpileModule(code, { fileName: path, compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ESNext, sourceMap: true, inlineSources: true }, reportDiagnostics: true });
    const error = compiled.diagnostics?.find(item => item.category === ts.DiagnosticCategory.Error);
    if (error) {
      const location = error.file?.getLineAndCharacterOfPosition(error.start ?? 0);
      throw new ProjectCompileError(`${path}：${ts.flattenDiagnosticMessageText(error.messageText, '\n')}`, { file: path, line: (location?.line ?? 0) + 1, column: (location?.character ?? 0) + 1 });
    }
    modules.set(path, compiled.outputText);
    if (compiled.sourceMapText) mappings.set(path, new TraceMap(compiled.sourceMapText));
  }
  function resolve(base: string, imported: string) {
    if (imported === 'zod' && options.presetZod !== false) return imported;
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
  for (const path of paths) {
    const file = ts.createSourceFile(path, project.files[path], ts.ScriptTarget.ES2022, true);
    const checkImport = (node: ts.Node) => {
      const imported = ts.isImportDeclaration(node) || ts.isExportDeclaration(node) ? node.moduleSpecifier
        : ts.isCallExpression(node) && node.expression.kind === ts.SyntaxKind.ImportKeyword ? node.arguments[0] : undefined;
      if (imported && ts.isStringLiteral(imported)) {
        try { resolve(path, imported.text); }
        catch (error) {
          const location = file.getLineAndCharacterOfPosition(imported.getStart(file));
          throw new ProjectCompileError(error instanceof Error ? error.message : '导入路径无效', { file: path, line: location.line + 1, column: location.character + 1 });
        }
      }
      ts.forEachChild(node, checkImport);
    };
    checkImport(file);
  }
  function load(path: string) {
    if (path === 'zod') return 'export const z = globalThis.__projectZod; export default z;';
    const code = modules.get(path);
    if (code === undefined) throw new Error('模块不在工程中');
    return code;
  }
  /** 栈里所有能映射回工程源码的帧，从最内层到最外层。 */
  function frames(stack: string): SourceLocation[] {
    const found: SourceLocation[] = [];
    for (const match of stack.matchAll(/\(([^()\n]+):(\d+):(\d+)\)/g)) {
      const mapping = mappings.get(match[1]);
      if (!mapping) continue;
      const position = originalPositionFor(mapping, { line: Number(match[2]), column: Number(match[3]) - 1 });
      if (position.line) found.push({ file: match[1], line: position.line, column: (position.column ?? 0) + 1 });
    }
    return found;
  }
  function source(stack: string): SourceLocation | undefined {
    return frames(stack)[0];
  }
  return { resolve, load, source, frames };
}
