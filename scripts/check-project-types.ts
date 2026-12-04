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
import { getBatchLessons, parseBatchId, type CourseBatchId } from '../src/lib/project-course/batches';
import {
  auditConversationalLessons,
  summarizeCatalogDistribution,
  type ConversationAuditViolation,
} from '../src/lib/project-course/conversation-audit';
import type { LessonConversation, ProjectLesson, SnapshotTarget } from '../src/lib/project-course/guide';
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

const baseHost = ts.createCompilerHost(options);
const libSourceCache = new Map<string, ts.SourceFile | undefined>();
const declarationSourceFile = ts.createSourceFile(declarationFile, declarations, ts.ScriptTarget.ES2022, true);
const fileSourceCache = new Map<string, ts.SourceFile>();

function languageKey(language: ts.ScriptTarget | ts.CreateSourceFileOptions): string {
  return typeof language === 'number' ? String(language) : String(language.languageVersion);
}

function getCachedLibSourceFile(
  file: string,
  language: ts.ScriptTarget | ts.CreateSourceFileOptions,
  onError?: (message: string) => void,
  create?: boolean,
): ts.SourceFile | undefined {
  const key = `${file}:${languageKey(language)}`;
  if (!libSourceCache.has(key)) {
    libSourceCache.set(key, baseHost.getSourceFile(file, language, onError, create));
  }
  return libSourceCache.get(key);
}

function getCachedVirtualSourceFile(
  file: string,
  source: string,
  language: ts.ScriptTarget | ts.CreateSourceFileOptions,
): ts.SourceFile {
  const key = `${file}\0${languageKey(language)}\0${source}`;
  let cached = fileSourceCache.get(key);
  if (!cached) {
    cached = ts.createSourceFile(file, source, language, true);
    fileSourceCache.set(key, cached);
  }
  return cached;
}

function formatDiagnostic(item: ts.Diagnostic, stripPrefix: string): ProjectTypeDiagnostic {
  const point = item.file?.getLineAndCharacterOfPosition(item.start ?? 0);
  return {
    file: item.file ? normalize(item.file.fileName).replace(stripPrefix, '') : '(compiler options)',
    line: point ? point.line + 1 : null,
    column: point ? point.character + 1 : null,
    code: item.code,
    message: ts.flattenDiagnosticMessageText(item.messageText, '\n'),
  };
}

export function inspectProjectTypes(project: ProjectSource): ProjectTypeDiagnostic[] {
  let compilation: ReturnType<typeof compileProject>;
  try { compilation = compileProject(project); }
  catch (error) {
    const source = error instanceof ProjectCompileError ? error.source : undefined;
    return [{ file: source?.file ?? project.entry, line: source?.line ?? null, column: source?.column ?? null, code: 'project', message: error instanceof Error ? error.message : String(error) }];
  }
  const files = new Map(Object.entries(project.files).map(([file, source]) => [virtualRoot + file, source]));
  files.set(declarationFile, declarations);
  const host: ts.CompilerHost = {
    ...baseHost,
    fileExists: file => files.has(normalize(file)) || (normalize(file).startsWith(libRoot) && ts.sys.fileExists(file)),
    readFile: file => files.get(normalize(file)) ?? (normalize(file).startsWith(libRoot) ? ts.sys.readFile(file) : undefined),
    getSourceFile: (file, language, onError, create) => {
      const normalized = normalize(file);
      if (normalized === declarationFile) return declarationSourceFile;
      const source = files.get(normalized);
      if (source !== undefined) return getCachedVirtualSourceFile(file, source, language);
      return normalized.startsWith(libRoot) ? getCachedLibSourceFile(file, language, onError, create) : undefined;
    },
    getCurrentDirectory: () => virtualRoot,
    resolveModuleNames: (names, containingFile) => names.map(name => {
      // Bare zod uses the runtime's generated v3 ambient declaration, never the host's v4 package.
      if (name === 'zod') return undefined;
      try {
        const file = compilation.resolve(normalize(containingFile).slice(virtualRoot.length), name);
        return { resolvedFileName: virtualRoot + file, extension: ts.Extension.Ts };
      } catch { return undefined; }
    }),
  };
  const program = ts.createProgram([...files.keys()], options, host);
  return ts.getPreEmitDiagnostics(program)
    .filter(item => item.category === ts.DiagnosticCategory.Error)
    .map(item => formatDiagnostic(item, virtualRoot));
}

function inspectBatchedProjects(uniqueProjects: readonly { key: string; project: ProjectSource }[]): Map<string, ProjectTypeDiagnostic[]> {
  const results = new Map<string, ProjectTypeDiagnostic[]>();
  const batchEntries: { key: string; prefix: string; project: ProjectSource; compilation: ReturnType<typeof compileProject> }[] = [];
  const files = new Map<string, string>([[declarationFile, declarations]]);
  const compilations = new Map<string, ReturnType<typeof compileProject>>();

  for (const { key, project } of uniqueProjects) {
    try {
      const compilation = compileProject(project);
      const prefix = `${virtualRoot}p${batchEntries.length}/`;
      batchEntries.push({ key, prefix, project, compilation });
      compilations.set(prefix, compilation);
      for (const [file, source] of Object.entries(project.files)) {
        files.set(prefix + file, source);
      }
    } catch (error) {
      const source = error instanceof ProjectCompileError ? error.source : undefined;
      results.set(key, [{
        file: source?.file ?? project.entry,
        line: source?.line ?? null,
        column: source?.column ?? null,
        code: 'project',
        message: error instanceof Error ? error.message : String(error),
      }]);
    }
  }

  if (batchEntries.length === 0) return results;

  const batchOptions: ts.CompilerOptions = {
    ...options,
    moduleDetection: ts.ModuleDetectionKind.Force,
  };
  const edges = new Map<string, string[]>();
  const host: ts.CompilerHost = {
    ...baseHost,
    fileExists: file => files.has(normalize(file)) || (normalize(file).startsWith(libRoot) && ts.sys.fileExists(file)),
    readFile: file => files.get(normalize(file)) ?? (normalize(file).startsWith(libRoot) ? ts.sys.readFile(file) : undefined),
    getSourceFile: (file, language, onError, create) => {
      const normalized = normalize(file);
      if (normalized === declarationFile) return declarationSourceFile;
      const source = files.get(normalized);
      if (source !== undefined) return getCachedVirtualSourceFile(file, source, language);
      return normalized.startsWith(libRoot) ? getCachedLibSourceFile(file, language, onError, create) : undefined;
    },
    getCurrentDirectory: () => virtualRoot,
    resolveModuleNames: (names, containingFile) => {
      const norm = normalize(containingFile);
      const match = norm.match(/^(\/__project_type_audit__\/p\d+\/)(.*)$/);
      const compilation = match ? compilations.get(match[1]) : undefined;
      const deps: string[] = [];
      const resolved = names.map(name => {
        if (name === 'zod' || !match || !compilation) {
          deps.push(name);
          return undefined;
        }
        try {
          const target = compilation.resolve(match[2], name);
          const full = match[1] + target;
          deps.push(full);
          return { resolvedFileName: full, extension: ts.Extension.Ts };
        } catch {
          deps.push(`MISSING:${name}`);
          return undefined;
        }
      });
      edges.set(norm, deps);
      return resolved;
    },
  };

  const program = ts.createProgram([...files.keys()], batchOptions, host);
  const closureDigestCache = new Map<string, string>();
  const closureDiagnostics = new Map<string, ProjectTypeDiagnostic[]>();

  function getClosureDigest(file: string): string {
    const cached = closureDigestCache.get(file);
    if (cached) return cached;
    const visited = new Set<string>();
    const stack = [file];
    const parts: string[] = [];
    while (stack.length > 0) {
      const current = stack.pop()!;
      if (visited.has(current)) continue;
      visited.add(current);
      const rel = current.replace(/^\/__project_type_audit__\/p\d+\//, '');
      const deps = edges.get(current) ?? [];
      parts.push(`${rel}:${files.get(current) ?? ''}->${deps.map(d => d.replace(/^\/__project_type_audit__\/p\d+\//, '')).join(',')}`);
      for (const dep of deps) {
        if (files.has(dep)) stack.push(dep);
      }
    }
    parts.sort();
    const hash = createHash('sha256').update(parts.join('\0')).digest('hex');
    closureDigestCache.set(file, hash);
    return hash;
  }

  for (const entry of batchEntries) {
    const diags: ProjectTypeDiagnostic[] = [];
    for (const relFile of Object.keys(entry.project.files).sort()) {
      const fullPath = entry.prefix + relFile;
      const closureKey = getClosureDigest(fullPath);
      let fileDiags = closureDiagnostics.get(closureKey);
      if (fileDiags === undefined) {
        const sf = program.getSourceFile(fullPath);
        fileDiags = sf
          ? [...program.getSyntacticDiagnostics(sf), ...program.getSemanticDiagnostics(sf)]
              .filter(item => item.category === ts.DiagnosticCategory.Error)
              .map(item => formatDiagnostic(item, entry.prefix))
          : [];
        closureDiagnostics.set(closureKey, fileDiags);
      }
      diags.push(...fileDiags);
    }
    results.set(entry.key, diags);
  }

  return results;
}

type CourseProjects = Pick<ProjectLesson, 'id' | 'title' | 'status' | 'starter' | 'reference'> & {
  optional?: boolean;
  input?: string;
  suggestedInputs?: ProjectLesson['suggestedInputs'];
  conversation?: LessonConversation;
  prerequisites?: string[];
  blocks?: unknown;
};
type Variant = { lessonId: string; kind: SnapshotTarget; sourceDigest: string };
const digest = (source: string) => createHash('sha256').update(source).digest('hex');

export interface InspectProjectLessonsOptions {
  requireAllMigrated?: boolean;
  enforceFullCatalogDistribution?: boolean;
}

export function inspectProjectLessons(
  lessons: readonly CourseProjects[],
  auditOptions: InspectProjectLessonsOptions = {},
) {
  const uniqueSources = new Map<string, ProjectSource>();
  const versions = new Map<string, { projectId: string; version: string; sources: Set<string>; variants: Variant[] }>();
  const pending: {
    lessonId: string;
    lessonTitle: string;
    kind: SnapshotTarget;
    project: ProjectSource;
    files: string[];
    source: string;
    sourceDigest: string;
    metadataError?: ProjectTypeDiagnostic;
  }[] = [];

  const published = lessons.filter(lesson => lesson.status === 'published');
  let migrated = 0;

  for (const lesson of published) {
    const targets: { kind: SnapshotTarget; project: ProjectSource }[] = [
      { kind: 'starter', project: lesson.starter },
    ];
    if (lesson.conversation) {
      migrated++;
      if (lesson.conversation.mode === 'two-round') {
        targets.push({ kind: 'intermediate', project: lesson.conversation.intermediate });
      }
    }
    targets.push({ kind: 'reference', project: lesson.reference });

    for (const { kind, project } of targets) {
      const files = Object.keys(project.files).sort();
      const source = JSON.stringify({ entry: project.entry, files: files.map(file => [file, project.files[file]]) });
      const sourceDigest = digest(source);
      let metadataError: ProjectTypeDiagnostic | undefined;
      try {
        readProjectSource(project);
        if (!uniqueSources.has(source)) uniqueSources.set(source, project);
      } catch (error) {
        metadataError = {
          file: project.entry,
          line: null,
          column: null,
          code: 'project',
          message: error instanceof Error ? error.message : String(error),
        };
      }
      const versionKey = JSON.stringify([project.id, project.version]);
      const version = versions.get(versionKey) ?? { projectId: project.id, version: project.version, sources: new Set<string>(), variants: [] };
      version.sources.add(source);
      version.variants.push({ lessonId: lesson.id, kind, sourceDigest });
      versions.set(versionKey, version);
      pending.push({ lessonId: lesson.id, lessonTitle: lesson.title, kind, project, files, source, sourceDigest, metadataError });
    }
  }

  const diagnosticsBySource = inspectBatchedProjects(
    [...uniqueSources.entries()].map(([key, project]) => ({ key, project })),
  );

  const results = pending.map(item => ({
    lessonId: item.lessonId,
    lessonTitle: item.lessonTitle,
    kind: item.kind,
    projectId: item.project.id,
    version: item.project.version,
    entry: item.project.entry,
    sourceDigest: item.sourceDigest,
    files: item.files,
    diagnostics: item.metadataError ? [item.metadataError] : (diagnosticsBySource.get(item.source) ?? []),
  }));

  const conflicts = [...versions.values()]
    .filter(version => version.sources.size > 1)
    .map(({ projectId, version, variants }) => ({ projectId, version, variants }));

  const conversationViolations: ConversationAuditViolation[] = auditConversationalLessons(published, auditOptions);
  const distribution = summarizeCatalogDistribution(published);

  return {
    summary: {
      lessons: published.length,
      migrated,
      variants: results.length,
      uniqueSources: uniqueSources.size,
      uniqueVersions: versions.size,
      errors: results.reduce((sum, row) => sum + row.diagnostics.length, 0),
      versionConflicts: conflicts.length,
      conversationViolations: conversationViolations.length,
      distribution,
    },
    conflicts,
    conversationViolations,
    results,
  };
}

function parseCliArgs(argv: readonly string[]): { batch?: CourseBatchId; output?: string } {
  let batch: CourseBatchId | undefined;
  let output: string | undefined;
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === '--batch') {
      const raw = argv[++i];
      const parsed = parseBatchId(raw);
      if (!parsed) throw new Error(`无效的批次参数：${raw ?? '(空)'}（可选 B1..B8）`);
      batch = parsed;
    } else if (arg.startsWith('--batch=')) {
      const raw = arg.slice('--batch='.length);
      const parsed = parseBatchId(raw);
      if (!parsed) throw new Error(`无效的批次参数：${raw}（可选 B1..B8）`);
      batch = parsed;
    } else if (!arg.startsWith('-')) {
      output = arg;
    } else {
      throw new Error(`未知参数：${arg}`);
    }
  }
  return { batch, output };
}

async function main() {
  const { batch, output: rawOutput } = parseCliArgs(process.argv.slice(2));
  const selectedLessons = batch ? getBatchLessons(batch) : projectLessons;
  const startedAt = Date.now();
  const commit = () => execFileSync('git', ['rev-parse', 'HEAD'], { encoding: 'utf8' }).trim();
  const start = commit();
  const report = {
    commit: start,
    batch: batch ?? 'ALL',
    compilerVersion: ts.version,
    declarationDigest: digest(zodDeclarations),
    environment: { target: 'ES2022', module: 'ESNext', moduleResolution: 'Bundler', strict: true, skipLibCheck: true, noEmit: true, types: [], lib: ['lib.es2022.d.ts'], console: ['log', 'error'], zod: 'generated locked-package zod/v3', imports: 'compileProject().resolve' },
    ...inspectProjectLessons(selectedLessons, {
      requireAllMigrated: true,
      enforceFullCatalogDistribution: !batch,
    }),
    commitAtEnd: commit(),
    elapsedMs: Date.now() - startedAt,
  };
  const output = path.resolve(rawOutput ?? path.join(tmpdir(), 'project-course-type-audit.json'));
  await writeFile(output, JSON.stringify(report, null, 2) + '\n');
  for (const row of report.results) {
    if (row.diagnostics.length > 0 || batch) {
      console.log(`${row.lessonId} ${row.kind} ${row.version}: ${row.diagnostics.length} error(s)`);
    }
    for (const error of row.diagnostics) console.error(`  ${error.file}:${error.line}:${error.column} ${typeof error.code === 'number' ? 'TS' : ''}${error.code} ${error.message}`);
  }
  for (const conflict of report.conflicts) console.error(`Version conflict: ${conflict.projectId}/${conflict.version}: ${conflict.variants.map(row => `${row.lessonId}/${row.kind}`).join(', ')}`);
  for (const violation of report.conversationViolations) {
    console.error(`[Gate ${violation.gate}] ${violation.lessonId}: ${violation.message}`);
  }
  console.log(JSON.stringify({ batch: report.batch, ...report.summary, elapsedMs: report.elapsedMs, report: output }));
  if (report.commitAtEnd !== start) { console.error('Checkout changed during the audit; rerun against a stable commit.'); process.exitCode = 2; }
  else if (report.summary.errors || report.conflicts.length || report.conversationViolations.length) process.exitCode = 1;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  void main().catch(error => { console.error(error); process.exitCode = 1; });
}
