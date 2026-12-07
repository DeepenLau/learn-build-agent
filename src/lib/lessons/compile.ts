import ts from 'typescript';

export type CompileResult = { ok: true; js: string } | { ok: false; message: string; line?: number };

/** 课时代码可以 import 的包：网页里换成沙箱提供的模拟实现，写法和本地项目一致。 */
const IMPORT_OPENAI = /^import\s+OpenAI\s+from\s+["']openai["'];?[ \t]*$/m;

/** 把课时的 TypeScript 转成沙箱能执行的 JavaScript，只擦除类型，不做类型检查。 */
export function compileLesson(source: string): CompileResult {
  // 原地替换成一行声明，保持行号不变
  const prepared = source.replace(IMPORT_OPENAI, 'const OpenAI = globalThis.__OpenAI;');
  const other = /^[ \t]*import\s/m.exec(prepared);
  if (other) {
    const line = prepared.slice(0, other.index).split('\n').length;
    return { ok: false, message: '这里只能 import OpenAI from "openai"，其他函数和工具平台已经提供，不用 import。', line };
  }
  const out = ts.transpileModule(prepared, {
    fileName: 'lesson.ts',
    reportDiagnostics: true,
    compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.None },
  });
  const diagnostic = out.diagnostics?.[0];
  if (diagnostic) {
    const line = diagnostic.file && diagnostic.start != null ? diagnostic.file.getLineAndCharacterOfPosition(diagnostic.start).line + 1 : undefined;
    return { ok: false, message: '语法错误：' + ts.flattenDiagnosticMessageText(diagnostic.messageText, ' '), line };
  }
  return { ok: true, js: out.outputText.replace(/^export \{\};?\s*$/m, '') };
}
