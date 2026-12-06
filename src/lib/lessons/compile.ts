import ts from 'typescript';

export type CompileResult = { ok: true; js: string } | { ok: false; message: string; line?: number };

/** 把课时的 TypeScript 转成沙箱能执行的 JavaScript，只擦除类型，不做类型检查。 */
export function compileLesson(source: string): CompileResult {
  const out = ts.transpileModule(source, {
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
