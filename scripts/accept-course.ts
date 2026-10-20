import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { chapters, publishedLessons } from '../src/lib/course/catalog';
import { runExerciseChecks } from '../src/lib/execution/check';
import { inspectCourse } from './course-audit';

async function main() {
  const output = resolve(process.argv[2] ?? '.scratch/online-course/evidence/12-course-report.json');
  const structure = inspectCourse(chapters, publishedLessons, await readFile('docs/course-outline.md', 'utf8'));
  const rows = [];
  for (const entry of chapters.flatMap(chapter => chapter.lessons).filter(entry => entry.status === 'published')) {
    const lesson = publishedLessons[entry.id];
    const exercise = lesson?.exercise;
    if (!exercise) { rows.push({ id: entry.id, status: 'unexpected-failure', error: '缺少练习' }); continue; }
    const reference = await runExerciseChecks(exercise, exercise.reference);
    const failure = await runExerciseChecks(exercise, exercise.failureCode);
    const status = reference.status === 'passed' && failure.status === 'failed' ? 'passed' : 'unexpected-failure';
    rows.push({ id: entry.id, title: lesson.title, version: lesson.version, exerciseVersion: exercise.version, checksVersion: exercise.checksVersion, status,
      reference: { status: reference.status, rows: reference.rows }, failure: { status: failure.status, rows: failure.rows },
      unverified: ['约 10 分钟的真人试学', ...(exercise.simulation ? ['真实模型质量'] : []), ...(entry.optional ? ['供应商真实联网能力'] : [])] });
    console.log(`${entry.id}: reference=${reference.status}, deliberate-failure=${failure.status}`);
  }
  const report = { generatedAt: new Date().toISOString(), mode: 'simulated', catalog: { chapters: chapters.length, lessons: chapters.flatMap(chapter => chapter.lessons).length, published: rows.length, distribution: chapters.slice(0, 5).map(chapter => chapter.lessons.filter(lesson => lesson.status === 'published').length) }, structure,
    summary: { correctPasses: rows.filter(row => row.reference?.status === 'passed').length, expectedFailures: rows.filter(row => row.failure?.status === 'failed').length, unexpectedFailures: rows.filter(row => row.status !== 'passed').length },
    unverified: ['OpenAI 与 DeepSeek 的真实联网调用：本命令不读取凭据、不访问供应商。', '真人试学时长与模型答案质量。', '外部参考链接只检查 URL 语法；不以批量运行结果声称远端内容仍有效。'], lessons: rows };
  await mkdir(dirname(output), { recursive: true });
  await writeFile(output, JSON.stringify(report, null, 2) + '\n');
  console.log(JSON.stringify({ ...report.summary, structureErrors: structure.length, output }));
  if (structure.length || report.summary.unexpectedFailures) process.exitCode = 1;
}
void main().catch(error => { console.error(error); process.exitCode = 1; });
