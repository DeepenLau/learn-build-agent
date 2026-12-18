import assert from 'node:assert/strict';
import test from 'node:test';
import { compileLesson } from '../src/lib/lessons/compile';
import { courseData } from '../src/lib/lessons/catalog';
import { referenceOf } from '../src/lib/lessons/practice';
import { hiddenFiles } from '../src/lib/lessons/coding/project-files';
import { startFiles } from '../src/lib/lessons/coding/project-view';
import { runLesson } from '../src/lib/lessons/runner';
import { parseSession, sessionSnapshots, sessionTree } from '../src/lib/lessons/session-view';
import type { Lesson, TraceStep } from '../src/lib/lessons/types';

const course = courseData['coding-agent'];
const runTrace = async (lesson: Lesson, source: string): Promise<TraceStep[]> => {
  const compiled = compileLesson(source);
  if (!compiled.ok) throw new Error(compiled.message);
  const out = await runLesson({ mode: 'run', js: compiled.js, exports: lesson.exports, provides: lesson.provides, course: lesson.course, hidden: hiddenFiles(lesson), timeMs: 5000, virtualClock: true });
  assert.equal(out.mode, 'run');
  return out.mode === 'run' ? out.trace : [];
};
const line = (o: object) => JSON.stringify(o) + '\n';
const msg = (id: string, parentId: string | null, content: string) => line({ type: 'message', id, parentId, message: { role: 'user', content } });

test('追加写只把新行标成新的，整个覆盖要标出来', () => {
  const a = line({ type: 'session' }) + msg('m1', null, '你好');
  const b = a + msg('m2', 'm1', '在吗');
  assert.deepEqual(parseSession(b, a).lines.map((l) => l.fresh), [false, false, true]);
  assert.equal(parseSession(b, a).overwritten, false);
  const c = msg('m9', null, '只剩这一行');
  const over = parseSession(c, b);
  assert.deepEqual([over.overwritten, over.previousLines, over.lines[0].fresh], [true, 3, true]);
  assert.deepEqual(parseSession(a, '').lines.map((l) => l.fresh), [true, true], '新建的文件每行都是新的');
  assert.deepEqual(parseSession(a).lines.map((l) => l.fresh), [false, false], '运行前的文件不标新行');
});

test('行的类型：文件头、消息、写坏的行、不是消息记录的行', () => {
  const content = line({ type: 'session' }) + msg('m1', null, '你好') + line({ role: 'user', content: '裸消息' }) + '{"type":"message","id":"m2"';
  assert.deepEqual(parseSession(content).lines.map((l) => l.kind), ['header', 'message', 'other', 'broken']);
});

test('从叶子沿 parentId 走回开头，另一条分支挂在分叉的那条消息上', () => {
  const content = msg('m1', null, 'a') + msg('m2', 'm1', 'b') + msg('m3', 'm2', 'c') + msg('m4', 'm1', 'x') + msg('m5', 'm4', 'y');
  const { lines } = parseSession(content);
  const tree = sessionTree(lines);
  assert.equal(tree.leafId, 'm5');
  assert.deepEqual(tree.branch.map((b) => b.line.id), ['m1', 'm4', 'm5']);
  assert.deepEqual(tree.branch[0].forks.map((f) => [f.first.id, f.leaf.id, f.size]), [['m2', 'm3', 2]]);
  assert.equal(tree.offBranch, 2);
  assert.deepEqual(sessionTree(lines, 'm3').branch.map((b) => b.line.id), ['m1', 'm2', 'm3']);
});

test('6.1 起点代码每次覆盖文件，参考实现一行行追加，快照都从轨迹里回放出来', async () => {
  const lesson = course.lessons['session-jsonl'];
  const file = lesson.sessionFile!;
  const starter = sessionSnapshots(await runTrace(lesson, lesson.starter), file);
  const starterParsed = starter.map((s, i) => parseSession(s.content, i ? starter[i - 1].content : ''));
  assert.ok(starterParsed.some((p) => p.overwritten), '起点代码应该出现覆盖');
  assert.equal(starterParsed.at(-1)!.lines.length, 1);

  const ref = sessionSnapshots(await runTrace(lesson, referenceOf(lesson)), file);
  const refParsed = ref.map((s, i) => parseSession(s.content, i ? ref[i - 1].content : ''));
  assert.ok(refParsed.every((p) => !p.overwritten), '参考实现只追加');
  const last = refParsed.at(-1)!;
  assert.equal(last.lines[0].kind, 'header');
  assert.equal(sessionTree(last.lines).branch.length, last.lines.length - 1);
});

test('6.2、6.3 运行前就有会话文件；6.3 的树有两条分支', async () => {
  for (const id of ['session-resume', 'session-tree']) {
    const lesson = course.lessons[id];
    const initial = startFiles(lesson).find((f) => f.path === lesson.sessionFile)?.content;
    assert.ok(initial, `${lesson.num} 运行前应该有 ${lesson.sessionFile}`);
    const snaps = sessionSnapshots(await runTrace(lesson, referenceOf(lesson)), lesson.sessionFile!, initial);
    assert.deepEqual(snaps.map((s) => s.op), ['start'], '只读不改，读回来的内容和运行前一样，不再多一份');
  }
  const tree = course.lessons['session-tree'];
  const lines = parseSession(startFiles(tree).find((f) => f.path === tree.sessionFile)!.content).lines;
  const t = sessionTree(lines);
  assert.deepEqual([t.leafId, t.branch.length, t.offBranch], ['m10', 6, 4]);
  assert.deepEqual(t.branch[1].forks.map((f) => [f.first.id, f.leaf.id]), [['m3', 'm6']]);
  const resume = course.lessons['session-resume'];
  const kinds = parseSession(startFiles(resume).find((f) => f.path === resume.sessionFile)!.content).lines.map((l) => l.kind);
  assert.equal(kinds.at(-1), 'broken');
});
