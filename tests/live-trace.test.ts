import assert from 'node:assert/strict';
import test, { describe } from 'node:test';
import { compileLesson } from '../src/lib/lessons/compile';
import { runLesson, type FileChanges } from '../src/lib/lessons/runner';
import type { TraceStep } from '../src/lib/lessons/types';

describe('live-trace', { concurrency: true }, () => {

test('「运行」进行中，轨迹边跑边交出来：能看到还在运行的命令，最后一份和结果一致', async () => {
  const compiled = compileLesson('async function main() { await runCommand("echo a"); await runCommand("sleep 0.5"); await runCommand("echo b"); }');
  if (!compiled.ok) throw new Error(compiled.message);
  const snapshots: TraceStep[][] = [];
  const out = await runLesson(
    { mode: 'run', js: compiled.js, exports: ['main'], provides: ['runCommand'], course: 'coding-agent', timeMs: 5000 },
    { onTrace: (trace) => snapshots.push(trace) },
  );
  assert.equal(out.mode, 'run');
  const running = snapshots.find((t) => t.some((s) => s.args?.command === 'sleep 0.5' && s.result === undefined));
  assert.ok(running, '应该有一份快照里 sleep 0.5 还没有结果');
  assert.ok(!running.some((s) => s.args?.command === 'echo b'), '那时 echo b 还没开始');
  assert.ok(snapshots.length >= 2, `只交出了 ${snapshots.length} 份`);
  if (out.mode === 'run') assert.equal(out.trace.length, 3);
});

test('「提交」的检查不交实时轨迹', async () => {
  const compiled = compileLesson('async function main() { await runCommand("echo a"); }');
  if (!compiled.ok) throw new Error(compiled.message);
  let count = 0;
  await runLesson(
    { mode: 'submit', js: compiled.js, exports: ['main'], provides: ['runCommand'], course: 'coding-agent', timeMs: 5000, checks: [{ label: 'x', src: 'async (ctx) => { await ctx.exp.main(); }' }] },
    { onTrace: () => count++ },
  );
  assert.equal(count, 0);
});

test('「运行」进行中，项目文件改动边跑边交出来：中途能看到已写的文件，还没写的不在里面', async () => {
  const compiled = compileLesson('async function main() { fs.writeFileSync("src/first.js", "1"); await runCommand("sleep 0.5"); fs.writeFileSync("src/second.js", "2"); }');
  if (!compiled.ok) throw new Error(compiled.message);
  const snapshots: FileChanges[] = [];
  const out = await runLesson(
    { mode: 'run', js: compiled.js, exports: ['main'], provides: ['fs', 'runCommand'], course: 'agent-harness', timeMs: 5000 },
    { onFiles: (files) => snapshots.push(files) },
  );
  const has = (files: FileChanges, name: string) => Object.keys(files.changed).some((p) => p.endsWith('/' + name));
  const midway = snapshots.find((f) => has(f, 'first.js') && !has(f, 'second.js'));
  assert.ok(midway, `中途应该有一份只含 first.js 的改动，实际交出 ${snapshots.length} 份`);
  assert.ok(out.mode === 'run' && out.files && has(out.files, 'second.js'), '最后的结果里有 second.js');
});
});
