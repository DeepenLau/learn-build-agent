import { spawn } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { executeSandbox } from '../src/lib/execution/sandbox';
import { simulateProjectModel } from '../src/lib/execution/project-simulation';
import { projectModelBudget } from '../src/lib/models/project';
import { getBatchLessons, parseBatchId, type CourseBatchId } from '../src/lib/project-course/batches';
import {
  EXPECTED_CATALOG_DISTRIBUTION,
  summarizeCatalogDistribution,
} from '../src/lib/project-course/conversation-audit';
import type { LessonConversation, ProjectLesson } from '../src/lib/project-course/guide';
import { runProjectChecks } from '../src/lib/project-course/guide-checks';
import { projectLessons } from '../src/lib/project-course/lessons';

const ALL_BATCHES: readonly CourseBatchId[] = ['B1', 'B2', 'B3', 'B4', 'B5', 'B6', 'B7', 'B8'];

export interface PolarityLessonResult {
  lessonId: string;
  mode: LessonConversation['mode'];
  ok: boolean;
  starterRed?: number;
  intermediateRed?: number;
  intermediateNormalStatus?: string;
  referencePassed: number;
  referenceTotal: number;
  errors: string[];
}

export async function checkLessonPolarity(lesson: ProjectLesson): Promise<PolarityLessonResult> {
  const errors: string[] = [];
  if ('blocks' in lesson && (lesson as { blocks?: unknown }).blocks !== undefined) {
    errors.push('存在已废弃的过渡字段 blocks');
  }
  const mode = lesson.conversation.mode;
  const hasCodeDiff = mode !== 'diagnostic';

  let starterRed: number | undefined;
  let intermediateRed: number | undefined;
  let intermediateNormalStatus: string | undefined;

  if (hasCodeDiff) {
    const starterReport = await runProjectChecks(lesson, { project: lesson.starter, revision: 0 });
    const failedRows = starterReport.rows.filter(row => !row.passed);
    starterRed = failedRows.length;
    if (starterReport.status === 'passed' || failedRows.length === 0) {
      errors.push('starter 意外全绿（需至少 1 项 Red）');
    }
  }

  if (lesson.conversation.mode === 'two-round') {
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
      errors.push('intermediate 意外全绿（需至少 1 项 Red）');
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

function formatResultLine(row: PolarityLessonResult): string {
  const summary = [
    row.starterRed !== undefined ? `starter Red=${row.starterRed}` : 'starter=reference',
    row.intermediateRed !== undefined ? `intermediate Red=${row.intermediateRed} (normal=${row.intermediateNormalStatus})` : undefined,
    `reference Green=${row.referencePassed}/${row.referenceTotal}`,
  ].filter(Boolean).join(', ');
  return `${row.ok ? 'PASS' : 'FAIL'} [${row.mode}] ${row.lessonId}: ${summary}`;
}

function parseCliArgs(argv: readonly string[]): {
  batch?: CourseBatchId;
  concurrency: number;
  workers: number;
  inProcess: boolean;
} {
  let batch: CourseBatchId | undefined;
  let concurrency = 1;
  let workers = 3;
  let inProcess = false;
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
    } else if (arg === '--concurrency') {
      const parsed = Number(argv[++i]);
      if (!Number.isInteger(parsed) || parsed < 1) throw new Error('无效并发数');
      concurrency = parsed;
    } else if (arg === '--workers') {
      const parsed = Number(argv[++i]);
      if (!Number.isInteger(parsed) || parsed < 1) throw new Error('无效进程数');
      workers = parsed;
    } else if (arg === '--in-process') {
      inProcess = true;
    } else {
      throw new Error(`未知参数：${arg}`);
    }
  }
  return { batch, concurrency, workers, inProcess };
}

async function runWithConcurrency<T, R>(
  items: readonly T[],
  concurrency: number,
  worker: (item: T) => Promise<R>,
): Promise<R[]> {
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

interface BatchRunSummary {
  batch: CourseBatchId;
  checked: number;
  passed: number;
  failed: number;
  elapsedMs: number;
  exitCode: number;
}

function runBatchSubprocess(batch: CourseBatchId, concurrency: number): Promise<BatchRunSummary> {
  const scriptPath = fileURLToPath(import.meta.url);
  const tsxCli = path.resolve(path.dirname(scriptPath), '../node_modules/tsx/dist/cli.mjs');
  return new Promise((resolve, reject) => {
    const child = spawn(
      process.execPath,
      [tsxCli, scriptPath, '--batch', batch, '--concurrency', String(concurrency), '--in-process'],
      { stdio: ['ignore', 'pipe', 'pipe'] },
    );
    let stdout = '';
    let stderr = '';
    child.stdout.on('data', chunk => {
      const text = String(chunk);
      stdout += text;
      process.stdout.write(text);
    });
    child.stderr.on('data', chunk => {
      const text = String(chunk);
      stderr += text;
      process.stderr.write(text);
    });
    child.on('error', reject);
    child.on('close', code => {
      const lines = stdout.trim().split('\n').filter(Boolean);
      const last = lines.at(-1);
      try {
        const parsed = JSON.parse(last ?? '') as BatchRunSummary;
        resolve({ ...parsed, exitCode: code ?? 1 });
      } catch {
        const expected = getBatchLessons(batch).length;
        resolve({
          batch,
          checked: expected,
          passed: 0,
          failed: expected,
          elapsedMs: 0,
          exitCode: code ?? 1,
        });
        if (stderr) process.stderr.write(stderr);
      }
    });
  });
}

function validateFullDistribution() {
  const distribution = summarizeCatalogDistribution(projectLessons);
  const errors: string[] = [];
  if (distribution.total !== EXPECTED_CATALOG_DISTRIBUTION.total) {
    errors.push(`全库课时数应为 ${EXPECTED_CATALOG_DISTRIBUTION.total}（当前 ${distribution.total}）`);
  }
  if (
    distribution.required !== EXPECTED_CATALOG_DISTRIBUTION.required ||
    distribution.optional !== EXPECTED_CATALOG_DISTRIBUTION.optional
  ) {
    errors.push(
      `必修/选修配比应为 ${EXPECTED_CATALOG_DISTRIBUTION.required}+${EXPECTED_CATALOG_DISTRIBUTION.optional}（当前 ${distribution.required}+${distribution.optional}）`,
    );
  }
  for (const mode of ['single-round', 'two-round', 'diagnostic'] as const) {
    if (distribution.modes[mode] !== EXPECTED_CATALOG_DISTRIBUTION.modes[mode]) {
      errors.push(`拓扑 ${mode} 应为 ${EXPECTED_CATALOG_DISTRIBUTION.modes[mode]}（当前 ${distribution.modes[mode]}）`);
    }
  }
  for (const scaffold of ['challenge', 'guided'] as const) {
    if (distribution.scaffolds[scaffold] !== EXPECTED_CATALOG_DISTRIBUTION.scaffolds[scaffold]) {
      errors.push(`支架 ${scaffold} 应为 ${EXPECTED_CATALOG_DISTRIBUTION.scaffolds[scaffold]}（当前 ${distribution.scaffolds[scaffold]}）`);
    }
  }
  return { distribution, errors };
}

async function main() {
  const { batch, concurrency, workers, inProcess } = parseCliArgs(process.argv.slice(2));
  const startedAt = Date.now();

  if (!batch && !inProcess) {
    const { distribution, errors: distributionErrors } = validateFullDistribution();
    const summaries = await runWithConcurrency(ALL_BATCHES, workers, b => runBatchSubprocess(b, concurrency));
    const checked = summaries.reduce((sum, s) => sum + s.checked, 0);
    const passed = summaries.reduce((sum, s) => sum + s.passed, 0);
    const failed = summaries.reduce((sum, s) => sum + s.failed, 0);
    const nonZeroBatches = summaries.filter(s => s.exitCode !== 0).map(s => s.batch);
    for (const error of distributionErrors) {
      console.error(`CATALOG DISTRIBUTION ERROR: ${error}`);
    }
    console.log(JSON.stringify({
      batch: 'ALL',
      checked,
      passed,
      failed,
      distribution,
      distributionErrors: distributionErrors.length,
      nonZeroBatches,
      workers,
      concurrency,
      elapsedMs: Date.now() - startedAt,
    }));
    if (failed > 0 || nonZeroBatches.length > 0 || distributionErrors.length > 0 || checked !== EXPECTED_CATALOG_DISTRIBUTION.total) {
      process.exitCode = 1;
    }
    return;
  }

  const targets = batch ? getBatchLessons(batch) : projectLessons;
  const distributionCheck = !batch ? validateFullDistribution() : null;
  let failures = 0;

  const results = await runWithConcurrency(targets, concurrency, async lesson => {
    const row = await checkLessonPolarity(lesson);
    const line = formatResultLine(row);
    if (row.ok) {
      console.log(line);
    } else {
      failures++;
      console.error(line);
      for (const message of row.errors) console.error(`  - ${message}`);
    }
    return row;
  });

  const distributionErrors = distributionCheck?.errors ?? [];
  for (const error of distributionErrors) {
    console.error(`CATALOG DISTRIBUTION ERROR: ${error}`);
  }

  console.log(JSON.stringify({
    batch: batch ?? 'ALL',
    checked: results.length,
    passed: results.length - failures,
    failed: failures,
    ...(distributionCheck ? { distribution: distributionCheck.distribution, distributionErrors: distributionErrors.length } : {}),
    concurrency,
    elapsedMs: Date.now() - startedAt,
  }));
  if (failures > 0 || distributionErrors.length > 0) process.exitCode = 1;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  void main().catch(error => { console.error(error); process.exitCode = 1; });
}
