import assert from 'node:assert/strict';
import test from 'node:test';
import { format } from 'prettier';
import { compileLesson } from '../src/lib/lessons/compile';
import { PRETTIER_OPTIONS } from '../src/lib/lessons/format';
import { courseData } from '../src/lib/lessons/catalog';
import { lessonOrder, lessons } from '../src/lib/lessons/curriculum';
import { parsePractice, realign, referenceOf } from '../src/lib/lessons/practice';
import { REAL_CALL_CAP } from '../src/lib/lessons/real-model';
import { runLesson, type RunOutcome } from '../src/lib/lessons/runner';
import type { Lesson } from '../src/lib/lessons/types';

const compile = (source: string) => {
  const out = compileLesson(source);
  if (!out.ok) throw new Error(out.message);
  return out.js;
};
const run = (lesson: Lesson, source: string) =>
  runLesson({ mode: 'run', js: compile(source), exports: lesson.exports, provides: lesson.provides, course: lesson.course, timeMs: 3000 });
const submit = async (lesson: Lesson, source: string) => {
  const out = await runLesson({ mode: 'submit', js: compile(source), exports: lesson.exports, provides: lesson.provides, course: lesson.course, timeMs: 10_000, checks: lesson.checks.map((c) => ({ label: c.label, src: c.test.toString() })) });
  assert.equal(out.mode, 'submit');
  return (out as Extract<RunOutcome, { mode: 'submit' }>).results;
};
const firstFailure = (results: Awaited<ReturnType<typeof submit>>) => results.find((r) => !r.ok && !r.skipped);

test('课程顺序覆盖第 0～8 章与选修 E1～E8 共 47 课', () => {
  assert.equal(lessonOrder.length, 47);
  assert.equal(lessonOrder[0], 'first-call');
  assert.equal(lessonOrder.at(-1), 'framework-loop');
});

// COURSE=coding-agent pnpm test 只跑一门课
const allLessons = Object.values(courseData)
  .filter((course) => !process.env.COURSE || course.id === process.env.COURSE)
  .flatMap((course) => course.order.map((id) => course.lessons[id]));

for (const lesson of allLessons) {
  test(`${lesson.course} ${lesson.num} ${lesson.title}`, async (t) => {
    await t.test('起点代码和参考实现已经格式化（不对就运行 pnpm format:lessons）', async () => {
      assert.equal(await format(lesson.starter, PRETTIER_OPTIONS), lesson.starter);
      assert.equal(await format(referenceOf(lesson), PRETTIER_OPTIONS), referenceOf(lesson));
    });

    await t.test('起点代码能运行，但过不了检查', async () => {
      const out = await run(lesson, lesson.starter);
      assert.equal(out.mode, 'run');
      const results = await submit(lesson, lesson.starter);
      assert.ok(results.some((r) => !r.ok), '起点代码不应通过全部检查');
    });

    await t.test('参考实现通过全部检查', async () => {
      const results = await submit(lesson, referenceOf(lesson));
      const failed = firstFailure(results);
      assert.equal(failed, undefined, failed ? `${failed.label}：${failed.error?.message}` : '');
    });

    await t.test('真实运行的请求上限至少是参考实现在模拟模型下请求次数的两倍', async () => {
      const out = await run(lesson, referenceOf(lesson));
      assert.equal(out.mode, 'run');
      const { calls } = out as Extract<RunOutcome, { mode: 'run' }>;
      const cap = lesson.realCap ?? REAL_CALL_CAP;
      assert.ok(calls * 2 <= cap, `参考实现请求了 ${calls} 次模型，真实运行上限是 ${cap}，在课时数据里把 realCap 至少设成 ${calls * 2}`);
    });

    await t.test('逐字符照着敲完，结果与参考实现一致，待写标记不偏移', () => {
      const { text, pending } = parsePractice(lesson.practice);
      let lines = text.split('\n'), marks = pending.slice();
      marks.forEach((mark, i) => {
        if (!mark) return;
        while (lines[i] !== mark.text) {
          const next = lines.slice();
          next[i] = mark.free ? mark.text : mark.text.slice(0, lines[i].length + 1);
          marks = realign(lines, next, marks);
          lines = next;
        }
      });
      assert.equal(lines.join('\n'), referenceOf(lesson));
      assert.deepEqual(marks.map((m) => m?.text ?? null), pending.map((m) => m?.text ?? null));
    });

    for (const mistake of lesson.mistakes ?? []) {
      await t.test(`常见错误「${mistake.name}」停在「${mistake.fails}」`, async () => {
        const reference = referenceOf(lesson);
        assert.ok(reference.includes(mistake.replace[0]), '替换的片段在参考实现里找不到');
        const failed = firstFailure(await submit(lesson, reference.replace(mistake.replace[0], mistake.replace[1])));
        assert.equal(failed?.label, mistake.fails);
      });
    }
  });
}

test('运行超时会保留已有的轨迹', async () => {
  const lesson = lessons.timeout;
  const out = await runLesson({ mode: 'run', js: compile(lesson.starter), exports: lesson.exports, provides: lesson.provides, timeMs: 800 });
  assert.equal(out.mode, 'run');
  if (out.mode !== 'run') return;
  assert.equal(out.timeout, true);
  assert.equal(out.trace.filter((s) => s.kind === 'model').length, 1);
});

test('同步死循环会被打断', async () => {
  const out = await runLesson({ mode: 'run', js: 'async function main() { while (true) {} }', exports: ['main'], provides: [], timeMs: 500 });
  assert.equal(out.mode === 'run' && out.timeout, true);
});

test('报错带上学员代码的行号', async () => {
  const out = await runLesson({ mode: 'run', js: 'async function main() {\n  const x = null;\n  x.y;\n}', exports: ['main'], provides: [], timeMs: 1000 });
  assert.equal(out.mode === 'run' && out.error?.line, 3);
});

test('编译擦掉类型后，空行和长语句不影响报错行号', async () => {
  const source = 'import OpenAI from "openai";\n\ntype Todo = { title: string };\n\nasync function main(): Promise<void> {\n  const todo: Todo | null = null;\n\n  if (!todo) throw new Error("没有待办");\n}\n';
  const out = await runLesson({ mode: 'run', js: compile(source), exports: ['main'], provides: [], timeMs: 1000 });
  assert.equal(out.mode === 'run' && out.error?.line, 8);
});
