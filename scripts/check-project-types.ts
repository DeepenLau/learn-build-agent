import path from 'node:path';
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { fileURLToPath } from 'node:url';
import ts from 'typescript';
import { compileProject, ProjectCompileError } from '../src/lib/execution/project';
import { zodDeclarations } from '../src/lib/execution/generated/zod-declarations';
import type { ProjectSource } from '../src/lib/execution/types';
import type { ProjectLesson } from '../src/lib/project-course/guide';
import { projectLessons } from '../src/lib/project-course/lessons';
import { readProjectSource } from '../src/lib/project-course/source';

export interface ProjectTypeDiagnostic {
  file: string; line: number | null; column: number | null; code: number | 'project'; message: string;
}
const options: ts.CompilerOptions = {
  target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ESNext,
  moduleResolution: ts.ModuleResolutionKind.Bundler, strict: true, skipLibCheck: true,
  noEmit: true, allowImportingTsExtensions: true, types: [], lib: ['lib.es2022.d.ts'],
};
const virtualRoot = '/__project_type_audit__/';
const declarationFile = `${virtualRoot}runtime.d.ts`;
const declarations = `${zodDeclarations}\ndeclare const console: { log(...values: unknown[]): void; error(...values: unknown[]): void };\n`;
const normalize = (file: string) => file.replaceAll('\\', '/');
const libRoot = normalize(path.dirname(ts.getDefaultLibFilePath(options))) + '/';

export function inspectProjectTypes(project: ProjectSource): ProjectTypeDiagnostic[] {
  let compilation: ReturnType<typeof compileProject>;
  try { compilation = compileProject(project); }
  catch (error) {
    const source = error instanceof ProjectCompileError ? error.source : undefined;
    return [{ file: source?.file ?? project.entry, line: source?.line ?? null, column: source?.column ?? null, code: 'project', message: error instanceof Error ? error.message : String(error) }];
  }
  const files = new Map(Object.entries(project.files).map(([file, source]) => [virtualRoot + file, source]));
  files.set(declarationFile, declarations);
  const host = ts.createCompilerHost(options), readSource = host.getSourceFile;
  const library = (file: string) => normalize(file).startsWith(libRoot);
  host.fileExists = file => files.has(normalize(file)) || library(file) && ts.sys.fileExists(file);
  host.readFile = file => files.get(normalize(file)) ?? (library(file) ? ts.sys.readFile(file) : undefined);
  host.getSourceFile = (file, language, onError, create) => {
    const source = files.get(normalize(file));
    return source === undefined ? (library(file) ? readSource(file, language, onError, create) : undefined) : ts.createSourceFile(file, source, language, true);
  };
  host.getCurrentDirectory = () => virtualRoot;
  host.resolveModuleNames = (names, containingFile) => names.map(name => {
    // Bare zod uses the runtime's generated v3 ambient declaration, never the host's v4 package.
    if (name === 'zod') return undefined;
    try {
      const file = compilation.resolve(normalize(containingFile).slice(virtualRoot.length), name);
      return { resolvedFileName: virtualRoot + file, extension: ts.Extension.Ts };
    } catch { return undefined; }
  });
  const program = ts.createProgram([...files.keys()], options, host);
  return ts.getPreEmitDiagnostics(program).filter(item => item.category === ts.DiagnosticCategory.Error).map(item => {
    const point = item.file?.getLineAndCharacterOfPosition(item.start ?? 0);
    return {
      file: item.file ? normalize(item.file.fileName).replace(virtualRoot, '') : '(compiler options)',
      line: point ? point.line + 1 : null, column: point ? point.character + 1 : null,
      code: item.code, message: ts.flattenDiagnosticMessageText(item.messageText, '\n'),
    };
  });
}


type CourseProjects = Pick<ProjectLesson, 'id' | 'title' | 'status' | 'starter' | 'reference'>;
type Variant = { lessonId: string; kind: 'starter' | 'reference'; sourceDigest: string };
const digest = (source: string) => createHash('sha256').update(source).digest('hex');

export function inspectProjectLessons(lessons: readonly CourseProjects[]) {
  const cache = new Map<string, ProjectTypeDiagnostic[]>();
  const versions = new Map<string, { projectId: string; version: string; sources: Set<string>; variants: Variant[] }>();
  const results = [];
  for (const lesson of lessons.filter(lesson => lesson.status === 'published')) {
    for (const kind of ['starter', 'reference'] as const) {
      const project = lesson[kind];
      const files = Object.keys(project.files).sort();
      const source = JSON.stringify({ entry: project.entry, files: files.map(file => [file, project.files[file]]) });
      const sourceDigest = digest(source);
      let diagnostics: ProjectTypeDiagnostic[];
      try {
        readProjectSource(project);
        diagnostics = cache.get(source) ?? inspectProjectTypes(project);
        if (!cache.has(source)) cache.set(source, diagnostics);
      } catch (error) {
        diagnostics = [{ file: project.entry, line: null, column: null, code: 'project', message: error instanceof Error ? error.message : String(error) }];
      }
      const versionKey = JSON.stringify([project.id, project.version]);
      const version = versions.get(versionKey) ?? { projectId: project.id, version: project.version, sources: new Set<string>(), variants: [] };
      version.sources.add(source);
      version.variants.push({ lessonId: lesson.id, kind, sourceDigest });
      versions.set(versionKey, version);
      results.push({ lessonId: lesson.id, lessonTitle: lesson.title, kind, projectId: project.id, version: project.version, entry: project.entry, sourceDigest, files, diagnostics });
    }
  }
  const conflicts = [...versions.values()].filter(version => version.sources.size > 1).map(({ projectId, version, variants }) => ({ projectId, version, variants }));
  return {
    summary: { lessons: results.length / 2, variants: results.length, uniqueSources: cache.size, uniqueVersions: versions.size, errors: results.reduce((sum, row) => sum + row.diagnostics.length, 0), versionConflicts: conflicts.length },
    conflicts, results,
  };
}

async function main() {
  const commit = () => execFileSync('git', ['rev-parse', 'HEAD'], { encoding: 'utf8' }).trim();
  const start = commit();
  const report = {
    commit: start, compilerVersion: ts.version, declarationDigest: digest(zodDeclarations),
    environment: { target: 'ES2022', module: 'ESNext', moduleResolution: 'Bundler', strict: true, skipLibCheck: true, noEmit: true, types: [], lib: ['lib.es2022.d.ts'], console: ['log', 'error'], zod: 'generated locked-package zod/v3', imports: 'compileProject().resolve' },
    ...inspectProjectLessons(projectLessons), commitAtEnd: commit(),
  };
  const output = path.resolve(process.argv[2] ?? path.join(tmpdir(), 'project-course-type-audit.json'));
  await writeFile(output, JSON.stringify(report, null, 2) + '\n');
  for (const row of report.results) {
    console.log(`${row.lessonId} ${row.kind} ${row.version}: ${row.diagnostics.length} error(s)`);
    for (const error of row.diagnostics) console.error(`  ${error.file}:${error.line}:${error.column} ${typeof error.code === 'number' ? 'TS' : ''}${error.code} ${error.message}`);
  }
  for (const conflict of report.conflicts) console.error(`Version conflict: ${conflict.projectId}/${conflict.version}: ${conflict.variants.map(row => `${row.lessonId}/${row.kind}`).join(', ')}`);
  console.log(JSON.stringify({ ...report.summary, report: output }));
  if (report.commitAtEnd !== start) { console.error('Checkout changed during the audit; rerun against a stable commit.'); process.exitCode = 2; }
  else if (report.summary.errors || report.conflicts.length) process.exitCode = 1;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  void main().catch(error => { console.error(error); process.exitCode = 1; });
}
