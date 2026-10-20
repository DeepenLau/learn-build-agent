import assert from 'node:assert/strict';
import path from 'node:path';
import ts from 'typescript';
import { publishedLessons } from '../src/lib/course/catalog';

// Match the editor's intentional top-level await/return exceptions, not other errors.
const ignored = new Set([1108, 1375, 1378]);
for (const lesson of Object.values(publishedLessons)) {
  const exercise = lesson.exercise;
  if (!exercise) continue;
  for (const [name, code] of [['starter', exercise.starter], ['reference', exercise.reference]]) {
    const file = path.resolve(`.scratch/typecheck-${lesson.id}-${name}.ts`);
    const declarationFile = path.resolve('.scratch/course-typecheck.d.ts');
    const options: ts.CompilerOptions = { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ESNext, moduleResolution: ts.ModuleResolutionKind.Bundler, strict: true, skipLibCheck: true, noEmit: true, types: [] };
    const host = ts.createCompilerHost(options);
    const read = host.getSourceFile;
    host.getSourceFile = (name, languageVersion, onError, create) => name === file
      ? ts.createSourceFile(name, code, languageVersion, true)
      : name === declarationFile
        ? ts.createSourceFile(name, exercise.declarations ?? '', languageVersion, true)
        : read(name, languageVersion, onError, create);
    const program = ts.createProgram([file, declarationFile], options, host);
    const errors = ts.getPreEmitDiagnostics(program).filter(item => item.category === ts.DiagnosticCategory.Error && !ignored.has(item.code));
    assert.equal(errors.length, 0, `${lesson.id} ${name}: ${errors.map(error => `${error.code} ${ts.flattenDiagnosticMessageText(error.messageText, '\n')}`).join('\n')}`);
  }
  console.log(`${lesson.id}: starter and reference semantic diagnostics passed`);
}
