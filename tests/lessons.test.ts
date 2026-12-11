import assert from 'node:assert/strict';
import test from 'node:test';
import { format } from 'prettier';
import { compileLesson } from '../src/lib/lessons/compile';
import { PRETTIER_OPTIONS } from '../src/lib/lessons/format';
import { courseData } from '../src/lib/lessons/catalog';
import { lessonOrder, lessons } from '../src/lib/lessons/curriculum';
import { parsePractice, realign, referenceOf } from '../src/lib/lessons/practice';
import { providedPreviews } from '../src/lib/lessons/provided';
import { codingProvided } from '../src/lib/lessons/coding/provided';
import { addedFiles, filesSince, hiddenFiles } from '../src/lib/lessons/coding/project-files';
import { afterRunFiles, buildTree, diffFileLines, resolveProjectPath, startFiles, type TreeNode } from '../src/lib/lessons/coding/project-view';
import { REAL_CALL_CAP } from '../src/lib/lessons/real-model';
import { runLesson, type RunOutcome } from '../src/lib/lessons/runner';
import type { Lesson, ProvidedName } from '../src/lib/lessons/types';

const compile = (source: string) => {
  const out = compileLesson(source);
  if (!out.ok) throw new Error(out.message);
  return out.js;
};
const run = (lesson: Lesson, source: string) =>
  runLesson({ mode: 'run', js: compile(source), exports: lesson.exports, provides: lesson.provides, course: lesson.course, hidden: hiddenFiles(lesson), timeMs: 3000 });
const submit = async (lesson: Lesson, source: string) => {
  const out = await runLesson({ mode: 'submit', js: compile(source), exports: lesson.exports, provides: lesson.provides, course: lesson.course, hidden: hiddenFiles(lesson), timeMs: 10_000, checks: lesson.checks.map((c) => ({ label: c.label, src: c.test.toString() })) });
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

test('coding agent 课每一课已提供的函数都能预览：写过的截得出来源代码，模拟的有说明', () => {
  const course = courseData['coding-agent'];
  const skip = new Set(['fs', 'path']);
  for (const id of course.order) {
    const lesson = course.lessons[id];
    const previews = providedPreviews(lesson);
    for (const name of lesson.provides.filter((n) => !skip.has(n))) {
      const preview = previews.find((p) => p.name === name);
      assert.ok(preview, `${lesson.num} 已提供的 ${name} 不在 coding/provided.ts 里`);
      assert.ok(preview.code || preview.desc, `${lesson.num} 的 ${name} 既没有来源代码，也没有说明`);
      if (preview.from) {
        assert.ok(course.order.indexOf(preview.from.id) < course.order.indexOf(id), `${lesson.num} 的 ${name} 来自后面的课 ${preview.from.num}`);
        assert.match(preview.code!, /^(\/\/.*\n)*(async function|function|const) /);
      }
    }
  }
});

test('已提供工具卡片里列的 snippet、guidelines 和运行时的工具一致，4.1 之前不提', async () => {
  const course = courseData['coding-agent'];
  const withFields = Object.entries(codingProvided).flatMap(([name, source]) => (source.kind === 'code' && source.fields ? [{ name, values: source.fields.values }] : []));
  assert.ok(withFields.length >= 6, '读、改、跑命令这些工具都该列出 snippet 和 guidelines');
  const js = `async function main() { console.log(JSON.stringify({ ${withFields.map((f) => `${f.name}: { snippet: ${f.name}.snippet, guidelines: ${f.name}.guidelines }`).join(', ')} })); }`;
  const out = await runLesson({ mode: 'run', js, exports: ['main'], provides: withFields.map((f) => f.name as ProvidedName), course: 'coding-agent', timeMs: 3000 });
  assert.equal(out.mode, 'run');
  if (out.mode !== 'run') return;
  assert.equal(out.error, null);
  const actual = JSON.parse(out.logs.map((l) => l.t).join(''));
  for (const f of withFields) assert.deepEqual(f.values, actual[f.name], `${f.name} 卡片里的字段和运行时的不一致`);

  const before = providedPreviews(course.lessons['green-agent']).find((p) => p.name === 'readTool');
  const from = providedPreviews(course.lessons['system-prompt']).find((p) => p.name === 'readTool');
  assert.doesNotMatch(before?.code ?? '', /snippet/);
  assert.match(from?.code ?? '', /\n  \/\/ 4\.1 起：.*\n  snippet: "读取文件内容",\n  guidelines: \["看文件内容用 read，不要用 cat 或 sed"\],\n  parameters: \{/);
  assert.match(from?.note ?? '', /snippet 和 guidelines/);
});

test('shop 项目按课时进度加文件：之前的课里没有，从那一课起一直在', async () => {
  const course = courseData['coding-agent'];
  for (const since of new Set(Object.values(filesSince()))) assert.ok(course.order.includes(since), `${since} 不是这门课的课时`);
  const probe = async (id: string) => {
    const lesson = course.lessons[id];
    const out = await runLesson({ mode: 'run', js: compile('async function main() { console.log(["AGENTS.md", ".env", "logs/build.log", "src/price.js"].filter((f) => fs.existsSync(f)).join(",")); }'), exports: ['main'], provides: ['fs'], course: 'coding-agent', hidden: hiddenFiles(lesson), timeMs: 3000 });
    assert.equal(out.mode, 'run');
    return (out as Extract<RunOutcome, { mode: 'run' }>).logs.map((l) => l.t).join('').trim();
  };
  assert.equal(await probe('show-file'), 'src/price.js');
  assert.equal(await probe('grep-tool'), '.env,logs/build.log,src/price.js');
  assert.equal(await probe('agents-md'), 'AGENTS.md,.env,logs/build.log,src/price.js');
  assert.equal(await probe('session-resume'), 'AGENTS.md,.env,logs/build.log,src/price.js');
  assert.deepEqual(addedFiles(course.lessons['agents-md']), ['/workspace/AGENTS.md', 'AGENTS.md']);
  assert.deepEqual(addedFiles(course.lessons['show-file']), []);
});

test('「项目」页签：起点的文件跟着课时走，运行交回改动，叠出运行后的项目', async () => {
  const course = courseData['coding-agent'];
  const names = (nodes: TreeNode[]) => nodes.map((n) => n.name);
  const first = startFiles(course.lessons['show-file']);
  assert.ok(!first.some((f) => f.path.endsWith('/.env')), '2.x 之前还没有 .env');
  assert.deepEqual(names(buildTree(first)), ['/workspace/shop'], '只有一个子目录时合成一行，顶层那一行不能丢');
  const agents = startFiles(course.lessons['agents-md']);
  assert.deepEqual(agents.filter((f) => f.isNew).map((f) => f.path), ['/workspace/AGENTS.md', '/workspace/shop/AGENTS.md']);
  assert.deepEqual(names(buildTree(startFiles(course.lessons['session-resume']))), ['/home/me', '/workspace']);
  assert.deepEqual(names(buildTree(agents)[0].children!).slice(0, 2), ['shop', 'AGENTS.md'], '目录排在文件前面');

  assert.equal(resolveProjectPath('src/price.js'), '/workspace/shop/src/price.js');
  assert.equal(resolveProjectPath('./src/../README.md'), '/workspace/shop/README.md');
  assert.equal(resolveProjectPath('~/notes.txt'), '/home/me/notes.txt');

  const js = compile('async function main() { fs.writeFileSync("src/price.js", fs.readFileSync("src/price.js", "utf8").replace("cents / 100", "(cents / 100).toFixed(2)")); fs.writeFileSync("NOTES.md", "hi\\n"); fs.rmSync("README.md"); }');
  const out = await runLesson({ mode: 'run', js, exports: ['main'], provides: ['fs'], course: 'coding-agent', hidden: hiddenFiles(course.lessons['agents-md']), timeMs: 3000 });
  assert.equal(out.mode, 'run');
  if (out.mode !== 'run') return;
  assert.equal(out.error, null);
  assert.ok(out.files);
  assert.deepEqual(Object.keys(out.files.changed).sort(), ['/workspace/shop/NOTES.md', '/workspace/shop/src/price.js']);
  assert.deepEqual(out.files.removed, ['/workspace/shop/README.md']);
  const after = afterRunFiles(agents, out.files);
  const status = (path: string) => after.find((f) => f.path === '/workspace/shop/' + path)?.status;
  assert.deepEqual([status('src/price.js'), status('NOTES.md'), status('README.md'), status('src/cart.js')], ['modified', 'added', 'removed', undefined]);
  const price = after.find((f) => f.path.endsWith('/src/price.js'))!;
  assert.deepEqual(diffFileLines(price.before!, price.content).filter((d) => d.kind !== 'same'), [{ kind: 'del', oldNo: 2 }, { kind: 'add', newNo: 2 }]);
});
