import path from 'node:path';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { executeSandbox } from '../src/lib/execution/sandbox';
import { simulateProjectModel } from '../src/lib/execution/project-simulation';
import type { ProjectSource } from '../src/lib/execution/types';
import { projectModelBudget } from '../src/lib/models/project';
import { getBatchLessons, parseBatchId, type CourseBatchId } from '../src/lib/project-course/batches';
import { isConversationalLesson, type ProjectLesson } from '../src/lib/project-course/guide';
import { runProjectChecks } from '../src/lib/project-course/guide-checks';
import { projectLessons } from '../src/lib/project-course/lessons';

export interface PolarityLessonResult {
  lessonId: string;
  mode: 'single-round' | 'two-round' | 'diagnostic' | 'legacy';
  ok: boolean;
  starterRed?: number;
  intermediateRed?: number;
  intermediateNormalStatus?: string;
  referencePassed: number;
  referenceTotal: number;
  errors: string[];
}

function sourceDigest(project: ProjectSource): string {
  const files = Object.keys(project.files).sort();
  return createHash('sha256')
    .update(JSON.stringify({ entry: project.entry, files: files.map(file => [file, project.files[file]]) }))
    .digest('hex');
}

export async function checkLessonPolarity(lesson: ProjectLesson): Promise<PolarityLessonResult> {
  const errors: string[] = [];
  const conversational = isConversationalLesson(lesson);
  const mode = conversational ? lesson.conversation.mode : 'legacy';
  const hasCodeDiff = conversational
    ? lesson.conversation.mode !== 'diagnostic'
    : sourceDigest(lesson.starter) !== sourceDigest(lesson.reference);

  let starterRed: number | undefined;
  let intermediateRed: number | undefined;
  let intermediateNormalStatus: string | undefined;

  if (hasCodeDiff) {
    const starterReport = await runProjectChecks(lesson, { project: lesson.starter, revision: 0 });
    const failedRows = starterReport.rows.filter(row => !row.passed);
    starterRed = failedRows.length;
    if (starterReport.status === 'passed' || failedRows.length === 0) {
      errors.push(`starter 意外全绿（需至少 1 项 Red）`);
    }
  }

  if (conversational && lesson.conversation.mode === 'two-round') {
    const intermediate = lesson.conversation.intermediate;
    const normalRun = await executeSandbox(
      {
        project: intermediate,
        ...(lesson.sampleInput === undefined ? { data: lesson.input } : { input: lesson.sampleInput }),
        budget: projectModelBudget,
      },
      { simulatedModel: simulateProjectModel },
    );
    intermediateNormalStatus = normalRun.status;
    if (normalRun.status !== 'completed') {
      errors.push(`intermediate 默认正常输入运行未完成（status=${normalRun.status}，error=${normalRun.error ?? '无'}）`);
    }

    const intermediateReport = await runProjectChecks(lesson, { project: intermediate, revision: 0 });
    const failedRows = intermediateReport.rows.filter(row => !row.passed);
    intermediateRed = failedRows.length;
    if (intermediateReport.status === 'passed' || failedRows.length === 0) {
      errors.push(`intermediate 意外全绿（需至少 1 项 Red）`);
    }
  }

  const referenceReport = await runProjectChecks(lesson, { project: lesson.reference, revision: 0 });
  const passedRows = referenceReport.rows.filter(row => row.passed);
  if (referenceReport.status !== 'passed' || passedRows.length !== referenceReport.rows.length) {
    const failedIds = referenceReport.rows.filter(row => !row.passed).map(row => `${row.id}(${row.error ?? row.evidence ?? 'failed'})`);
    errors.push(`reference 未 100% 全绿：${failedIds.join('; ')}`);
  }

  return {
    lessonId: lesson.id,
    mode,
    ok: errors.length === 0,
    starterRed,
    intermediateRed,
    intermediateNormalStatus,
    referencePassed: passedRows.length,
    referenceTotal: referenceReport.rows.length,
    errors,
  };
}

function parseCliArgs(argv: readonly string[]): { batch?: CourseBatchId; includeLegacy: boolean; concurrency: number } {
  let batch: CourseBatchId | undefined;
  let includeLegacy = false;
  let concurrency = 4;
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
    } else if (arg === '--all') {
      includeLegacy = true;
    } else if (arg === '--concurrency') {
      const parsed = Number(argv[++i]);
      if (!Number.isInteger(parsed) || parsed < 1) throw new Error('无效并发数');
      concurrency = parsed;
    } else {
      throw new Error(`未知参数：${arg}`);
    }
  }
  return { batch, includeLegacy, concurrency };
}

async function runWithConcurrency<T, R>(items: readonly T[], concurrency: number, worker: (item: T) => Promise<R>): Promise<R[]> {
  const results = new Array<R>(items.length);
  let cursor = 0;
  const runners = Array.from({ length: Math.min(concurrency, items.length) }, async () => {
    for (;;) {
      const index = cursor++;
      if (index >= items.length) return;
      results[index] = await worker(items[index]);
    }
  });
  await Promise.all(runners);
  return results;
}

async function main() {
  const { batch, includeLegacy, concurrency } = parseCliArgs(process.argv.slice(2));
  const pool = batch ? getBatchLessons(batch) : projectLessons;
  const targets = includeLegacy || batch ? pool : pool.filter(isConversationalLesson);
  const startedAt = Date.now();
  const results = await runWithConcurrency(targets, concurrency, checkLessonPolarity);

  let failures = 0;
  for (const row of results) {
    const summary = [
      row.starterRed !== undefined ? `starter Red=${row.starterRed}` : 'starter=reference',
      row.intermediateRed !== undefined ? `intermediate Red=${row.intermediateRed} (normal=${row.intermediateNormalStatus})` : undefined,
      `reference Green=${row.referencePassed}/${row.referenceTotal}`,
    ].filter(Boolean).join(', ');
    if (row.ok) {
      console.log(`PASS [${row.mode}] ${row.lessonId}: ${summary}`);
    } else {
      failures++;
      console.error(`FAIL [${row.mode}] ${row.lessonId}: ${summary}`);
      for (const message of row.errors) console.error(`  - ${message}`);
    }
  }

  console.log(JSON.stringify({
    batch: batch ?? (includeLegacy ? 'ALL' : 'MIGRATED'),
    checked: results.length,
    passed: results.length - failures,
    failed: failures,
    elapsedMs: Date.now() - startedAt,
  }));
  if (failures > 0) process.exitCode = 1;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  void main().catch(error => { console.error(error); process.exitCode = 1; });
}
