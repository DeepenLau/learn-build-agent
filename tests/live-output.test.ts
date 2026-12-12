import assert from 'node:assert/strict';
import test from 'node:test';
import { compileLesson } from '../src/lib/lessons/compile';
import { runLesson, type LogLine, type RunOutcome } from '../src/lib/lessons/runner';

const compile = (source: string) => {
  const out = compileLesson(source);
  if (!out.ok) throw new Error(out.message);
  return out.js;
};

const SOURCE = `
async function main() {
  console.log("开始");
  for (const chunk of ["杭州", "有西湖"]) {
    await new Promise((r) => setTimeout(r, 5));
    process.stdout.write(chunk);
  }
  console.log("");
  console.warn("结束");
}
`;

test('「运行」时每条输出边跑边交给 onLog，process.stdout.write 不换行', async () => {
  const live: { line: LogLine; at: number }[] = [];
  const started = Date.now();
  const out = await runLesson(
    { mode: 'run', js: compile(SOURCE), exports: ['main'], provides: [], timeMs: 3000 },
    { onLog: (line) => live.push({ line, at: Date.now() - started }) },
  ) as Extract<RunOutcome, { mode: 'run' }>;
  assert.equal(out.error, null);
  const expected: LogLine[] = [
    { k: 'log', t: '开始' },
    { k: 'log', t: '杭州', w: true },
    { k: 'log', t: '有西湖', w: true },
    { k: 'log', t: '' },
    { k: 'warn', t: '结束' },
  ];
  assert.deepEqual(out.logs, expected);
  assert.deepEqual(live.map((l) => l.line), expected);
  // 第一条在等待之前就到了，不是运行结束后一起补发
  assert.ok(live[0].at < live[2].at);
});

test('「提交」不回调 onLog', async () => {
  const live: LogLine[] = [];
  await runLesson(
    { mode: 'submit', js: compile(SOURCE), exports: ['main'], provides: [], timeMs: 3000, checks: [{ label: '跑一遍', src: 'async (ctx) => { await ctx.exp.main(); }' }] },
    { onLog: (line) => live.push(line) },
  );
  assert.deepEqual(live, []);
});
