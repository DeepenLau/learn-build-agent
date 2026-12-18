import assert from 'node:assert/strict';
import test, { describe } from 'node:test';
import ts from 'typescript';
import { compileLesson } from '../src/lib/lessons/compile';
import { courseData } from '../src/lib/lessons/catalog';
import { chapterProblemFor } from '../src/lib/lessons/course-data';
import { lessonOrder, lessons } from '../src/lib/lessons/curriculum';
import { parsePractice, realign, referenceOf } from '../src/lib/lessons/practice';
import { clearLesson, loadLesson, saveLesson, type SavedLesson } from '../src/lib/lessons/progress';
import { providedPreviews } from '../src/lib/lessons/provided';
import { codingProvided } from '../src/lib/lessons/coding/provided';
import { addedFiles, filesSince, hiddenFiles } from '../src/lib/lessons/coding/project-files';
import { billingAddedFiles, billingFilesSince, billingHiddenFiles } from '../src/lib/lessons/harness/project-files';
import { courseHiddenFiles } from '../src/lib/lessons/project-files';
import { afterRunFiles, buildTree, diffFileLines, resolveProjectPath, startFiles, type TreeNode } from '../src/lib/lessons/coding/project-view';
import { REAL_CALL_CAP } from '../src/lib/lessons/real-model';
import { runLesson, type RunOutcome } from '../src/lib/lessons/runner';
import { estimateTokens, groupTrace, roundCalls, sharedPrefixBytes, splitInput, type TraceRound } from '../src/lib/lessons/trace-view';
import { harnessSnapshots } from '../src/lib/lessons/harness-view';
import type { Lesson, ProvidedName } from '../src/lib/lessons/types';
import { closeSandboxPool, formatInPool, runLessonInPool } from './helpers/sandbox-pool';

test.after(closeSandboxPool);

const compileCache = new Map<string, string>();
const compile = (source: string) => {
  const cached = compileCache.get(source);
  if (cached !== undefined) return cached;
  const out = compileLesson(source);
  if (!out.ok) throw new Error(out.message);
  compileCache.set(source, out.js);
  return out.js;
};
const run = (lesson: Lesson, source: string) =>
  runLessonInPool(
    { mode: 'run', js: compile(source), exports: lesson.exports, provides: lesson.provides, course: lesson.course, hidden: courseHiddenFiles(lesson), timeMs: 3000 },
    { affinity: lesson.course ?? 'build-agent' },
  );
const submit = async (lesson: Lesson, source: string) => {
  const out = await runLessonInPool(
    { mode: 'submit', js: compile(source), exports: lesson.exports, provides: lesson.provides, course: lesson.course, hidden: courseHiddenFiles(lesson), timeMs: 10_000, checks: lesson.checks.map((c) => ({ label: c.label, src: c.test.toString() })) },
    { affinity: lesson.course ?? 'build-agent' },
  );
  assert.equal(out.mode, 'submit');
  return (out as Extract<RunOutcome, { mode: 'submit' }>).results;
};
const firstFailure = (results: Awaited<ReturnType<typeof submit>>) => results.find((r) => !r.ok && !r.skipped);

describe('lessons suite', { concurrency: true }, () => {
// Start real-time tests first so their fixed wall-clock waits overlap with CPU-bound QuickJS work.
test('同步死循环会被打断', async () => {
  const out = await runLessonInPool(
    { mode: 'run', js: 'async function main() { while (true) {} }', exports: ['main'], provides: [], timeMs: 500, virtualClock: false },
    { priority: true },
  );
  assert.equal(out.mode === 'run' && out.timeout, true);
});

test('E3 askUser：interactive 模式下 confirm 交给页面回答，等待时间不算进运行时限', async () => {
  const lesson = courseData['coding-agent'].lessons['headless-confirm'];
  assert.equal(lesson.askUser, true);
  const js = compile(referenceOf(lesson).replace('const MODE: "interactive" | "print" = "print";', 'const MODE: "interactive" | "print" = "interactive";'));
  await Promise.all([
    ...[true, false].map(async (ok) => {
      const asked: string[] = [];
      const out = await runLesson(
        { mode: 'run', js, exports: lesson.exports, provides: lesson.provides, course: 'coding-agent', hidden: hiddenFiles(lesson), timeMs: 1000, askUser: true, virtualClock: true },
        { onConfirm: (question) => { asked.push(question); return new Promise((resolve) => setTimeout(() => resolve(ok), 1500)); } },
      );
      assert.equal(out.mode, 'run');
      if (out.mode !== 'run') return;
      assert.equal(out.timeout, false, '等学员点确认框的 1.5 秒不该算超时');
      assert.deepEqual(asked, ['要运行危险命令：rm -rf dist，确定吗？']);
      const said = out.logs.map((l) => l.t + (l.w ? '' : '\n')).join('');
      assert.match(said, ok ? /你选了「同意」[\s\S]*dist 目录已经删掉了/ : /你选了「拒绝」[\s\S]*你没有同意/);
      assert.equal(out.files?.removed.includes('/workspace/shop/dist/bundle.js'), ok);
    }),
    (async () => {
      const mock = await runLessonInPool({ mode: 'run', js, exports: lesson.exports, provides: lesson.provides, course: 'coding-agent', hidden: hiddenFiles(lesson), timeMs: 3000 });
      assert.equal(mock.mode, 'run');
      if (mock.mode === 'run') assert.match(mock.logs.map((l) => l.t).join('\n'), /模拟用户选了「拒绝」/, '没传 askUser 时还是模拟用户回答');
    })(),
  ]);
});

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
  test(`${lesson.course} ${lesson.num} ${lesson.title}`, { concurrency: true }, async (t) => {
    const reference = referenceOf(lesson);
    await Promise.all([
      t.test('起点代码和参考实现已经格式化（不对就运行 pnpm format:lessons）', async () => {
        const [fmtStarter, fmtRef] = await Promise.all([formatInPool(lesson.starter), formatInPool(reference)]);
        assert.equal(fmtStarter, lesson.starter);
        assert.equal(fmtRef, reference);
      }),

      t.test('起点代码能运行，但过不了检查', async () => {
        const [out, results] = await Promise.all([run(lesson, lesson.starter), submit(lesson, lesson.starter)]);
        assert.equal(out.mode, 'run');
        assert.ok(results.some((r) => !r.ok), '起点代码不应通过全部检查');
      }),

      t.test('参考实现通过全部检查', async () => {
        const results = await submit(lesson, reference);
        const failed = firstFailure(results);
        assert.equal(failed, undefined, failed ? `${failed.label}：${failed.error?.message}` : '');
      }),

      t.test('真实运行的请求上限至少是参考实现在模拟模型下请求次数的两倍', async () => {
        const out = await run(lesson, reference);
        assert.equal(out.mode, 'run');
        const { calls } = out as Extract<RunOutcome, { mode: 'run' }>;
        const cap = lesson.realCap ?? REAL_CALL_CAP;
        assert.ok(calls * 2 <= cap, `参考实现请求了 ${calls} 次模型，真实运行上限是 ${cap}，在课时数据里把 realCap 至少设成 ${calls * 2}`);
      }),

      t.test('逐字符照着敲完，结果与参考实现一致，待写标记不偏移', () => {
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
        assert.equal(lines.join('\n'), reference);
        assert.deepEqual(marks.map((m) => m?.text ?? null), pending.map((m) => m?.text ?? null));
      }),

      ...(lesson.mistakes ?? []).map((mistake) =>
        t.test(`常见错误「${mistake.name}」停在「${mistake.fails}」`, async () => {
          assert.ok(reference.includes(mistake.replace[0]), '替换的片段在参考实现里找不到');
          const failed = firstFailure(await submit(lesson, reference.replace(mistake.replace[0], mistake.replace[1])));
          assert.equal(failed?.label, mistake.fails);
        }),
      ),
    ]);
  });
}

test('运行超时会保留已有的轨迹', async () => {
  const lesson = lessons.timeout;
  const out = await runLessonInPool({ mode: 'run', js: compile(lesson.starter), exports: lesson.exports, provides: lesson.provides, timeMs: 800 });
  assert.equal(out.mode, 'run');
  if (out.mode !== 'run') return;
  assert.equal(out.timeout, true);
  assert.equal(out.trace.filter((s) => s.kind === 'model').length, 1);
});

test('报错带上学员代码的行号', async () => {
  const out = await runLessonInPool({ mode: 'run', js: 'async function main() {\n  const x = null;\n  x.y;\n}', exports: ['main'], provides: [], timeMs: 1000 });
  assert.equal(out.mode === 'run' && out.error?.line, 3);
});

test('编译擦掉类型后，空行和长语句不影响报错行号', async () => {
  const source = 'import OpenAI from "openai";\n\ntype Todo = { title: string };\n\nasync function main(): Promise<void> {\n  const todo: Todo | null = null;\n\n  if (!todo) throw new Error("没有待办");\n}\n';
  const out = await runLessonInPool({ mode: 'run', js: compile(source), exports: ['main'], provides: [], timeMs: 1000 });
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
  const out = await runLessonInPool({ mode: 'run', js, exports: ['main'], provides: withFields.map((f) => f.name as ProvidedName), course: 'coding-agent', timeMs: 3000 });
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

test('4.3 的模拟摘要只写压进去的内容，轨迹里估算的 token 数和 400 报错对得上', async () => {
  const lesson = courseData['coding-agent'].lessons['compaction'];
  const summaryOf = async (keep: number) => {
    const js = compile(referenceOf(lesson).replace('const KEEP_RECENT = 300', `const KEEP_RECENT = ${keep}`));
    const out = await runLessonInPool({ mode: 'run', js, exports: lesson.exports, provides: lesson.provides, course: 'coding-agent', hidden: hiddenFiles(lesson), timeMs: 5000 });
    assert.equal(out.mode, 'run');
    return (out as Extract<RunOutcome, { mode: 'run' }>).trace.find((s) => s.kind === 'model')?.response?.output_text ?? '';
  };
  const [kept, shortSummary, starter] = await Promise.all([
    summaryOf(300),
    summaryOf(50),
    runLessonInPool({ mode: 'run', js: compile(lesson.starter), exports: lesson.exports, provides: lesson.provides, course: 'coding-agent', hidden: hiddenFiles(lesson), timeMs: 5000 }),
  ]);
  assert.match(kept, /已完成：改过价格相关的代码，查过构建日志。/);
  assert.doesNotMatch(kept, /购物车|src\//, '购物车那段留在原文里，摘要不该提；具体文件留给 4.4');
  assert.match(shortSummary, /看过购物车的代码/);

  assert.equal(starter.mode, 'run');
  if (starter.mode !== 'run') return;
  const step = starter.trace.find((s) => s.kind === 'model');
  assert.ok(starter.error?.message.includes(`大约 ${estimateTokens(step?.request)} token`), `轨迹估算的 token 数和报错不一致：${starter.error?.message}`);
});

test('建议用哪种模型写在 modelTip 里，正文不再让学员去关真实模型开关', () => {
  const course = courseData['coding-agent'];
  const tips = course.order.map((id) => course.lessons[id]).filter((l) => l.modelTip);
  assert.deepEqual(tips.filter((l) => l.modelTip!.prefer === 'mock').map((l) => l.num), ['2.2', '2.3', '2.4', '3.3']);
  assert.deepEqual(tips.filter((l) => l.modelTip!.prefer === 'real').map((l) => l.num), ['1.4', '2.5', '3.4', '4.2', '7.1']);
  for (const l of tips) assert.match(l.modelTip!.why, /^[^<]{10,80}。$/, `${l.num} 的 modelTip.why 写一句话`);
  for (const id of course.order) {
    const l = course.lessons[id];
    assert.doesNotMatch([...l.body, l.after ?? ''].join(''), /关掉顶栏/, `${l.num} 的正文还在让学员关真实模型开关`);
  }
});

test('4.3 起点代码用模拟模型运行会超过上下文上限，token 数和正文写的一致', async () => {
  const lesson = courseData['coding-agent'].lessons['compaction'];
  const out = await runLessonInPool({ mode: 'run', js: compile(lesson.starter), exports: lesson.exports, provides: lesson.provides, course: 'coding-agent', hidden: hiddenFiles(lesson), timeMs: 5000 });
  assert.equal(out.mode, 'run');
  if (out.mode !== 'run') return;
  const tokens = Number(out.error?.message.match(/大约 (\d+) token，超过了上下文上限/)?.[1]);
  assert.ok(tokens >= 2200 && tokens < 2300, `起点代码应该被 400 拒绝，大约两千二百多 token，实际：${out.error?.message ?? '没有报错'}`);
  assert.match(lesson.body.join(''), /这次请求有两千二百多 token/);
});

test('已提供函数多出来的可选参数直接写进卡片代码，标出从哪一课起，代码能编译', () => {
  const course = courseData['coding-agent'];
  const card = (id: string, name: string) => providedPreviews(course.lessons[id]).find((p) => p.name === name);
  for (const id of course.order) {
    for (const p of providedPreviews(course.lessons[id])) {
      assert.doesNotMatch(p.note ?? '', /还多几个/, `${course.lessons[id].num} 的 ${p.name}：可选参数没能写进卡片代码`);
      if (p.code) compile(p.code);
    }
  }
  assert.doesNotMatch(card('agents-md', 'agentLoop')?.code ?? '', /transformContext/);
  const loop = card('compaction', 'agentLoop')?.code ?? '';
  assert.match(loop, /  transformContext\?: .*; \/\/ 4\.3 起\n/);
  assert.match(loop, /\/\/ 4\.3 起：.*\n    if \(options\.transformContext\) input = await options\.transformContext\(input\);\n    const response = await streamResponse\(\{/);
  assert.match(loop, /instructions: options\.instructions,/);
  assert.doesNotMatch(loop, /onMessage/);
  assert.match(card('compaction', 'agentLoop')?.note ?? '', /代码里用注释标出来了/);
  const later = card('session-jsonl', 'agentLoop')?.code ?? '';
  assert.match(later, /onMessage\?\.\(item\)/);
  assert.doesNotMatch(later.replace(/const add = [\s\S]*?\n  \};/, ''), /input\.push\(/, '往 input 加消息都要经过 add');
});

test('shop 项目按课时进度加文件：之前的课里没有，从那一课起一直在', async () => {
  const course = courseData['coding-agent'];
  for (const since of new Set(Object.values(filesSince()))) assert.ok(course.order.includes(since), `${since} 不是这门课的课时`);
  const probe = async (id: string) => {
    const lesson = course.lessons[id];
    const out = await runLessonInPool({ mode: 'run', js: compile('async function main() { console.log(["AGENTS.md", ".env", "logs/build.log", "src/price.js"].filter((f) => fs.existsSync(f)).join(",")); }'), exports: ['main'], provides: ['fs'], course: 'coding-agent', hidden: hiddenFiles(lesson), timeMs: 3000 });
    assert.equal(out.mode, 'run');
    return (out as Extract<RunOutcome, { mode: 'run' }>).logs.map((l) => l.t).join('').trim();
  };
  const [p1, p2, p3, p4] = await Promise.all([probe('show-file'), probe('grep-tool'), probe('agents-md'), probe('session-resume')]);
  assert.equal(p1, 'src/price.js');
  assert.equal(p2, '.env,logs/build.log,src/price.js');
  assert.equal(p3, 'AGENTS.md,.env,logs/build.log,src/price.js');
  assert.equal(p4, 'AGENTS.md,.env,logs/build.log,src/price.js');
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
  const out = await runLessonInPool({ mode: 'run', js, exports: ['main'], provides: ['fs'], course: 'coding-agent', hidden: hiddenFiles(course.lessons['agents-md']), timeMs: 3000 });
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

test('5.4 用户打的字出现在输出面板里：起点代码不取队列也打，参考实现取走时打一次', async () => {
  const lesson = courseData['coding-agent'].lessons['steering'];
  const typed = '[插话] 模拟用户打字：「等一下，formatDiscount 先别动，只修 formatPrice」';
  await Promise.all(([['起点代码', lesson.starter, '都改好了'], ['参考实现', referenceOf(lesson), '只改了 formatPrice']] as const).map(async ([name, source, answer]) => {
    const out = await runLessonInPool({ mode: 'run', js: compile(source), exports: lesson.exports, provides: lesson.provides, course: 'coding-agent', hidden: hiddenFiles(lesson), timeMs: 5000 });
    assert.equal(out.mode, 'run');
    if (out.mode !== 'run') return;
    const lines = out.logs.map((l) => l.t);
    assert.equal(lines.filter((t) => t === typed).length, 1, `${name}的输出里应该有一行插话：\n${lines.join('\n')}`);
    const said = lines.join('');
    assert.ok(said.indexOf(typed) < said.indexOf(answer), `${name}的插话应该打在 Agent 回答之前：\n${said}`);
  }));
});

test('5.4 课程模拟的 getSteeringMessages 和 simulateTyping 卡片里有简化版实现，能编译', () => {
  const lesson = courseData['coding-agent'].lessons['steering'];
  for (const name of ['getSteeringMessages', 'simulateTyping']) {
    const card = providedPreviews(lesson).find((p) => p.name === name);
    assert.ok(card?.code, `${name} 卡片里没有简化版实现`);
    assert.equal(card.from, undefined, `${name} 是课程模拟的，不该标出自哪一课`);
    assert.match(card.code, /function getSteeringMessages\(\): string\[\]/);
    compile(card.code);
  }
});

test('6.1 轨迹：onMessage 写会话文件单独成行，不挂在工具调用下面', async () => {
  const lesson = courseData['coding-agent'].lessons['session-jsonl'];
  const out = await runLessonInPool({ mode: 'run', js: compile(referenceOf(lesson)), exports: lesson.exports, provides: lesson.provides, course: 'coding-agent', hidden: hiddenFiles(lesson), timeMs: 5000 });
  assert.equal(out.mode, 'run');
  if (out.mode !== 'run') return;
  const entries = groupTrace(out.trace);
  entries.forEach((e, i) => {
    if (e.kind !== 'round') return;
    const group = roundCalls(entries, i);
    assert.equal(group.loose.length, 0, `第 ${e.n} 轮有分不清归属的步骤`);
    for (const c of group.calls) assert.ok(c.ops.every((o) => o.name !== 'fs.appendFileSync'), `${c.name} 下面挂了写会话文件的步骤`);
  });
  assert.ok(entries.some((e) => e.kind === 'tool' && e.step.outside && e.step.name === 'fs.appendFileSync'), '写会话文件应该单独成行');
});

test('6.2 轨迹：读会话文件记成一步程序调用，第 1 轮带着读回的 6 条之前的对话', async () => {
  const lesson = courseData['coding-agent'].lessons['session-resume'];
  const out = await runLessonInPool({ mode: 'run', js: compile(referenceOf(lesson)), exports: lesson.exports, provides: lesson.provides, course: 'coding-agent', hidden: hiddenFiles(lesson), timeMs: 5000 });
  assert.equal(out.mode, 'run');
  if (out.mode !== 'run') return;
  const entries = groupTrace(out.trace);
  assert.equal(entries[0].kind, 'tool');
  const read = entries[0].kind === 'tool' ? entries[0].step : null;
  assert.equal(read?.name, 'fs.readFileSync');
  assert.match(String(read?.result), /^8 行，\d+ 个字符$/);
  const round = entries.find((e): e is TraceRound => e.kind === 'round')!;
  const { history, users } = splitInput(round);
  assert.equal(history.length, 6);
  assert.deepEqual(users.map((u) => u.content), ['我们刚才改了什么？']);
});

test('已提供的 agentLoop 卡片标出这一课没用到的可选参数，用到的不标', () => {
  const course = courseData['coding-agent'];
  const card = (id: string) => providedPreviews(course.lessons[id]).find((p) => p.name === 'agentLoop')!;
  const mini = card('mini-pi');
  assert.match(mini.code!, /  onMessage\?: .*; \/\/ 6\.1 起，本课没用到\n/);
  assert.match(mini.code!, /  getSteeringMessages\?: .*; \/\/ 本课没用到\n/);
  assert.match(mini.code!, /  instructions\?: string; \/\/ 4\.1 起\n/);
  assert.match(mini.code!, /  beforeToolCall\?: Hook;\n/);
  assert.match(mini.code!, /\/\/ 6\.1 起（本课没用到）：/);
  assert.doesNotMatch(mini.code!, /maxSteps.*本课没用到/, '有默认值的 maxSteps 每课都在起作用，不标');
  assert.match(mini.note!, /这一课只传了 beforeToolCall、instructions；getSteeringMessages、transformContext、onMessage 没传/);
  assert.match(card('session-jsonl').code!, /  onMessage\?: .*; \/\/ 6\.1 起\n/);
});

test('billing 项目按课时进度加文件：之前的课里没有，从那一课起一直在', async () => {
  const course = courseData['agent-harness'];
  assert.ok(course, 'agent-harness 课程未注册');
  for (const since of new Set(Object.values(billingFilesSince()))) {
    assert.ok(course.order.includes(since), `${since} 不是 agent-harness 的已上线课时`);
  }
  const probe = async (id: string) => {
    const lesson = course.lessons[id];
    const out = await runLessonInPool({
      mode: 'run',
      js: compile('async function main() { console.log(["package.json", ".env", "src/price.js", "src/tax.js", "test/tax.test.js", ".agents/skills/tax-rules/SKILL.md", ".agents/skills/tax-rules/references/tax-table.md", ".agents/skills/invoice-format/SKILL.md", "logs/billing.log", "src/types.js", "test/types.test.js", "AGENTS.md"].filter((f) => fs.existsSync(f)).join(",")); }'),
      exports: ['main'],
      provides: ['fs'],
      course: 'agent-harness',
      hidden: billingHiddenFiles(lesson),
      timeMs: 3000,
    });
    assert.equal(out.mode, 'run');
    return (out as Extract<RunOutcome, { mode: 'run' }>).logs.map((l) => l.t).join('').trim();
  };
  const [b1, b2, b3, b4, b5, b6, b7, b8, b9] = await Promise.all([
    probe('hook-pipeline'),
    probe('tail-reminder'),
    probe('stop-gate'),
    probe('skill-index'),
    probe('stable-prefix'),
    probe('spill-to-tmp'),
    probe('overlay-worktree'),
    probe('review-loop'),
    probe('mini-harness'),
  ]);
  assert.equal(b1, 'package.json,.env,src/price.js');
  assert.equal(b2, 'package.json,.env,src/price.js,src/tax.js,test/tax.test.js');
  assert.equal(b3, 'package.json,.env,src/price.js,src/tax.js,test/tax.test.js');
  assert.equal(
    b4,
    'package.json,.env,src/price.js,src/tax.js,test/tax.test.js,.agents/skills/tax-rules/SKILL.md,.agents/skills/tax-rules/references/tax-table.md,.agents/skills/invoice-format/SKILL.md',
  );
  assert.equal(
    b5,
    'package.json,.env,src/price.js,src/tax.js,test/tax.test.js,.agents/skills/tax-rules/SKILL.md,.agents/skills/tax-rules/references/tax-table.md,.agents/skills/invoice-format/SKILL.md',
  );
  assert.equal(
    b6,
    'package.json,.env,src/price.js,src/tax.js,test/tax.test.js,.agents/skills/tax-rules/SKILL.md,.agents/skills/tax-rules/references/tax-table.md,.agents/skills/invoice-format/SKILL.md,logs/billing.log',
  );
  assert.equal(
    b7,
    'package.json,.env,src/price.js,src/tax.js,test/tax.test.js,.agents/skills/tax-rules/SKILL.md,.agents/skills/tax-rules/references/tax-table.md,.agents/skills/invoice-format/SKILL.md,logs/billing.log,src/types.js,test/types.test.js',
  );
  assert.equal(
    b8,
    'package.json,.env,src/price.js,src/tax.js,test/tax.test.js,.agents/skills/tax-rules/SKILL.md,.agents/skills/tax-rules/references/tax-table.md,.agents/skills/invoice-format/SKILL.md,logs/billing.log,src/types.js,test/types.test.js',
  );
  assert.equal(
    b9,
    'package.json,.env,src/price.js,src/tax.js,test/tax.test.js,.agents/skills/tax-rules/SKILL.md,.agents/skills/tax-rules/references/tax-table.md,.agents/skills/invoice-format/SKILL.md,logs/billing.log,src/types.js,test/types.test.js,AGENTS.md',
  );
  assert.deepEqual(billingAddedFiles(course.lessons['hook-pipeline']), []);
  assert.deepEqual(billingAddedFiles(course.lessons['tail-reminder']), ['src/tax.js', 'test/tax.test.js']);
  assert.deepEqual(billingAddedFiles(course.lessons['skill-index']), [
    '.agents/skills/tax-rules/SKILL.md',
    '.agents/skills/tax-rules/references/tax-table.md',
    '.agents/skills/invoice-format/SKILL.md',
  ]);
  assert.deepEqual(billingAddedFiles(course.lessons['spill-to-tmp']), ['logs/billing.log']);
  assert.deepEqual(billingAddedFiles(course.lessons['overlay-worktree']), ['src/types.js', 'test/types.test.js']);
  assert.deepEqual(billingAddedFiles(course.lessons['mini-harness']), ['AGENTS.md']);
});

test('agent-harness 运行时只为 agent-harness 课程加载，不影响另外两门课', async () => {
  const probeJs = compile('async function main() { console.log(typeof createHarness + ":" + (typeof process.cwd === "function" ? process.cwd() : "none")); }');
  await Promise.all(([
    ['build-agent', 'undefined:none'],
    ['coding-agent', 'undefined:/workspace/shop'],
    ['agent-harness', 'function:/workspace/billing'],
  ] as const).map(async ([course, expected]) => {
    const out = await runLessonInPool({
      mode: 'run',
      js: probeJs,
      exports: ['main'],
      provides: ['createHarness'],
      course,
      timeMs: 3000,
    });
    assert.equal(out.mode, 'run');
    if (out.mode !== 'run') return;
    assert.equal(out.error, null);
    assert.equal(out.logs.map((l) => l.t).join('').trim(), expected, `${course} 加载了错误的运行时`);
  }));
});

test('agent-harness 每一课已提供的函数都能预览，卡片代码都能编译，新参数带课时注释', () => {
  const course = courseData['agent-harness'];
  const skip = new Set(['fs', 'path']);
  for (const id of course.order) {
    const lesson = course.lessons[id];
    const previews = providedPreviews(lesson);
    for (const name of lesson.provides.filter((n) => !skip.has(n))) {
      const preview = previews.find((p) => p.name === name);
      assert.ok(preview, `${lesson.num} 已提供的 ${name} 不在 harness/provided.ts 里`);
      assert.ok(preview.code || preview.desc, `${lesson.num} 的 ${name} 既没有代码也没有说明`);
      assert.doesNotMatch(preview.note ?? '', /还多几个/, `${lesson.num} 的 ${name}：可选参数没能写进卡片代码`);
      if (preview.from) {
        assert.ok(course.order.indexOf(preview.from.id) < course.order.indexOf(id), `${lesson.num} 的 ${name} 来自后面的课 ${preview.from.num}`);
        assert.match(preview.code!, /^(\/\/.*\n)*(async function|function|const) /);
      }
      if (preview.code) compile(preview.code);
    }
  }
  const loop01 = providedPreviews(course.lessons['hook-pipeline']).find((p) => p.name === 'agentLoop')?.code ?? '';
  const loop02 = providedPreviews(course.lessons['tail-reminder']).find((p) => p.name === 'agentLoop')?.code ?? '';
  const loop43 = providedPreviews(course.lessons['batch-prune']).find((p) => p.name === 'agentLoop')?.code ?? '';
  const loop44 = providedPreviews(course.lessons['compaction-state']).find((p) => p.name === 'agentLoop')?.code ?? '';
  const loop51 = providedPreviews(course.lessons['spawn-agent']).find((p) => p.name === 'agentLoop')?.code ?? '';
  const loop52 = providedPreviews(course.lessons['agent-types']).find((p) => p.name === 'agentLoop')?.code ?? '';
  const loop53 = providedPreviews(course.lessons['parallel-abort']).find((p) => p.name === 'agentLoop')?.code ?? '';
  assert.doesNotMatch(loop01, /transformContext/);
  assert.match(loop02, /transformContext\?: .*; \/\/ 0\.2 起/);
  assert.doesNotMatch(loop43, /\bcompact\?:/);
  assert.match(loop44, /compact\?: .*; \/\/ 4\.4 起/);
  assert.match(loop44, /\/\/ 4\.4 起：/);
  assert.doesNotMatch(loop51, /\brole\?:/);
  assert.match(loop52, /role\?: string; \/\/ 5\.2 起/);
  assert.doesNotMatch(loop52, /\bsignal\?:/);
  assert.match(loop53, /signal\?: AbortSignal; \/\/ 5\.3 起/);
  assert.match(loop53, /\/\/ 5\.3 起：/);
  const harness02 = providedPreviews(course.lessons['tail-reminder']).find((p) => p.name === 'createHarness');
  assert.equal(harness02?.from?.id, 'hook-pipeline');
  assert.match(harness02?.code ?? '', /\/\/ 0\.2 起：/);
  assert.doesNotMatch(loop02, /afterToolCall/);
  const loop11 = providedPreviews(course.lessons['module-tests']).find((p) => p.name === 'agentLoop')?.code ?? '';
  assert.match(loop11, /afterToolCall\?: .*; \/\/ 1\.1 起/);
  assert.doesNotMatch(loop11, /onStop/);
  const harness11 = providedPreviews(course.lessons['module-tests']).find((p) => p.name === 'createHarness')?.code ?? '';
  assert.match(harness11, /\/\/ 1\.1 起：/);
  assert.doesNotMatch(harness11, /async function onStop/);
  const loop12 = providedPreviews(course.lessons['stop-gate']).find((p) => p.name === 'agentLoop')?.code ?? '';
  assert.match(loop12, /onStop\?: .*; \/\/ 1\.2 起/);
  assert.match(loop12, /maxStops\?: number; \/\/ 1\.2 起/);
  const harness12 = providedPreviews(course.lessons['stop-gate']).find((p) => p.name === 'createHarness')?.code ?? '';
  assert.match(harness12, /\/\/ 1\.2 起：/);
  const loadSkill = course.lessons['load-skill'];
  assert.ok(loadSkill, 'agent-harness 缺少 3.2 load-skill 课时');
  assert.equal(loadSkill.harnessTab, true, '3.2 load-skill 应开启 Harness 页签');
  const indexCard = providedPreviews(loadSkill).find((p) => p.name === 'buildSkillIndex');
  assert.equal(indexCard?.from?.id, 'skill-index');
  assert.match(indexCard?.code ?? '', /function buildSkillIndex/);
  const fmCard = providedPreviews(loadSkill).find((p) => p.name === 'parseFrontmatter');
  assert.equal(fmCard?.from?.id, 'skill-index');
  assert.match(fmCard?.code ?? '', /function parseFrontmatter/);
  const overlay61 = course.lessons['overlay-worktree'];
  assert.ok(overlay61, 'agent-harness 缺少 6.1 overlay-worktree 课时');
  assert.match(providedPreviews(overlay61).find((p) => p.name === 'createTools')?.code ?? '', /function createTools/);
  assert.match(providedPreviews(overlay61).find((p) => p.name === 'runProjectTests')?.code ?? '', /function runProjectTests/);
  const merge62 = course.lessons['three-way-merge'];
  assert.ok(merge62, 'agent-harness 缺少 6.2 three-way-merge 课时');
  const overlayCard = providedPreviews(merge62).find((p) => p.name === 'createOverlayFs');
  assert.equal(overlayCard?.from?.id, 'overlay-worktree');
  assert.match(overlayCard?.code ?? '', /function createOverlayFs/);
  const review63 = course.lessons['review-loop'];
  assert.ok(review63, 'agent-harness 缺少 6.3 review-loop 课时');
  const zodCard = providedPreviews(review63).find((p) => p.name === 'z');
  assert.ok(zodCard?.desc, '6.3 review-loop 缺少 z 的已提供说明');
  const mini71 = course.lessons['mini-harness'];
  assert.ok(mini71, 'agent-harness 缺少 7.1 mini-harness 课时');
  assert.equal(mini71.harnessTab, true);
  const miniPreviews = providedPreviews(mini71);
  for (const [name, fromId] of [
    ['protectPaths', 'hook-pipeline'],
    ['moduleTests', 'module-tests'],
    ['stopGate', 'stop-gate'],
    ['doomLoopBreaker', 'doom-loop'],
    ['planMode', 'plan-approval'],
    ['createExitPlanTool', 'plan-approval'],
    ['createUpdatePlanTool', 'update-plan'],
    ['planReminder', 'update-plan'],
    ['loadSkills', 'load-skill'],
    ['createLoadSkillTool', 'load-skill'],
    ['spillLargeOutput', 'spill-to-tmp'],
    ['readProjectFiles', 'overlay-worktree'],
    ['createMergeWorkersTool', 'three-way-merge'],
    ['createReviewGate', 'review-loop'],
  ] as const) {
    const card = miniPreviews.find((p) => p.name === name);
    assert.equal(card?.from?.id, fromId, `7.1 ${name} 预览应来自 ${fromId}`);
    assert.ok(card?.code, `7.1 ${name} 缺少来源代码预览`);
  }
  assert.match(miniPreviews.find((p) => p.name === 'loadContextFiles')?.code ?? '', /function loadContextFiles/);
  assert.match(miniPreviews.find((p) => p.name === 'buildSystemPrompt')?.code ?? '', /function buildSystemPrompt/);
  const loopE2 = providedPreviews(course.lessons['tool-search']).find((p) => p.name === 'agentLoop')?.code ?? '';
  const evalE3 = course.lessons['harness-eval'];
  assert.ok(evalE3, 'agent-harness 缺少 E3 harness-eval 课时');
  const loopE3 = providedPreviews(evalE3).find((p) => p.name === 'agentLoop')?.code ?? '';
  assert.doesNotMatch(loopE2, /\bonResponse\?:/);
  assert.match(loopE3, /onResponse\?: .*; \/\/ E3 起/);
  assert.match(loopE3, /\/\/ E3 起：/);
  const budgetE4 = course.lessons['subagent-budget'];
  assert.ok(budgetE4, 'agent-harness 缺少 E4 subagent-budget 课时');
  assert.equal(course.order.length, 27, 'agent-harness 应包含全部 27 课（23 节必修 + 4 节选修）');
  const loopE4 = providedPreviews(budgetE4).find((p) => p.name === 'agentLoop')?.code ?? '';
  assert.match(loopE4, /onResponse\?: .*; \/\/ E3 起/);
});

test('agent-harness 的 createHarness 链式组合 afterToolCall、合并多条 onStop 原因，并默认 3 次续跑上限', async () => {
  const js = compile(`
    async function main() {
      const h = createHarness({
        extensions: [
          {
            afterToolCall(ev: any) { return { output: ev.output + "|a" }; },
            onStop() { return { block: true, reason: "reason-1" }; },
          },
          {
            afterToolCall(ev: any) { return { isError: ev.output.endsWith("|a") }; },
            onStop() { return { block: true, reason: "reason-2" }; },
          },
        ],
      });
      const after = await h.afterToolCall({ toolName: "edit", input: {}, output: "ok", isError: false });
      const stop = await h.onStop({ text: "done", input: [], stopCount: 0, maxStops: 3 });
      const loop = await agentLoop({
        tools: [],
        input: [{ role: "user", content: "测试 onStop 默认上限" }],
        onStop: h.onStop,
      });
      console.log(JSON.stringify({ after, stop, stoppedBy: loop.stoppedBy, stopReason: loop.stopReason }));
    }
  `);
  const out = await runLessonInPool({
    mode: 'run',
    js,
    exports: ['main'],
    provides: ['createHarness', 'agentLoop'],
    course: 'agent-harness',
    timeMs: 3000,
  });
  assert.equal(out.mode, 'run');
  if (out.mode !== 'run') return;
  assert.equal(out.error, null);
  const actual = JSON.parse(out.logs.at(-1)!.t);
  assert.deepEqual(actual.after, { output: 'ok|a', isError: true });
  assert.deepEqual(actual.stop, { block: true, reason: 'reason-1\n\nreason-2' });
  assert.equal(actual.stoppedBy, 'stop-cap');
  assert.equal(actual.stopReason, 'reason-1\n\nreason-2');
  const stopSteps = out.trace.filter((s) => s.kind === 'tool' && s.name === 'onStop');
  assert.equal(stopSteps.length, 4);
  assert.equal(stopSteps.at(-1)?.args?.capped, true);
});

test('agent-harness 进度存在 agent-lab:lesson:agent-harness/<id> 下，不影响另外两门课', () => {
  const prevStorage = globalThis.localStorage;
  const store = new Map<string, string>();
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    value: {
      getItem: (k: string) => store.get(k) ?? null,
      setItem: (k: string, v: string) => { store.set(k, v); },
      removeItem: (k: string) => { store.delete(k); },
      clear: () => { store.clear(); },
      get length() { return store.size; },
      key: (i: number) => [...store.keys()][i] ?? null,
    },
  });
  try {
    const sample = (code: string): SavedLesson => ({
      phase: 'write',
      code,
      pending: null,
      ran: true,
      submitted: true,
      passed: true,
      hints: 0,
    });
    saveLesson('build-agent', 'hook-pipeline', sample('build'));
    saveLesson('coding-agent', 'hook-pipeline', sample('coding'));
    saveLesson('agent-harness', 'hook-pipeline', sample('harness'));

    assert.ok(store.has('agent-lab:lesson:agent-harness/hook-pipeline'));
    assert.equal(loadLesson('agent-harness', 'hook-pipeline')?.code, 'harness');
    assert.equal(loadLesson('build-agent', 'hook-pipeline')?.code, 'build');
    assert.equal(loadLesson('coding-agent', 'hook-pipeline')?.code, 'coding');

    clearLesson('agent-harness', 'hook-pipeline');
    assert.equal(loadLesson('agent-harness', 'hook-pipeline'), null);
    assert.equal(loadLesson('build-agent', 'hook-pipeline')?.code, 'build');
    assert.equal(loadLesson('coding-agent', 'hook-pipeline')?.code, 'coding');
  } finally {
    Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: prevStorage });
  }
});

test('agent-harness 运行时每轮在轨迹上报告 harness.state 快照，且只包含学员代码写入的字段', async () => {
  const lesson = courseData['agent-harness'].lessons['tail-reminder'];
  const out = await run(lesson, referenceOf(lesson));
  assert.equal(out.mode, 'run');
  if (out.mode !== 'run') return;
  assert.equal(out.error, null);
  const modelSteps = out.trace.filter((s) => s.kind === 'model');
  assert.ok(modelSteps.length >= 3, `应至少有 3 轮模型请求，实际 ${modelSteps.length}`);
  assert.deepEqual(modelSteps[0].harnessState, { mode: 'inspect', readFiles: ['src/price.js'] });
  assert.deepEqual(modelSteps[1].harnessState, { mode: 'inspect', readFiles: ['src/price.js', 'src/tax.js'] });
  assert.deepEqual(modelSteps[2].harnessState, { mode: 'inspect', readFiles: ['src/price.js', 'src/tax.js'] });

  // 未使用 createHarness 时不伪造 harnessState
  const bareJs = compile('async function main() { await agentLoop({ tools: [readTool], input: [{ role: "user", content: "读取 src/price.js 和 src/tax.js，总结它们导出的函数。" }] }); }');
  const bare = await runLessonInPool({
    mode: 'run',
    js: bareJs,
    exports: ['main'],
    provides: ['readTool', 'agentLoop'],
    course: 'agent-harness',
    timeMs: 3000,
  });
  assert.equal(bare.mode, 'run');
  if (bare.mode !== 'run') return;
  assert.ok(bare.trace.filter((s) => s.kind === 'model').every((s) => s.harnessState === undefined));
});

test('agent-harness 的 harnessState 快照兼容 afterToolCall 与 onStop 续跑/触顶轮次', async () => {
  const js = compile(`
    async function main() {
      const h1 = createHarness({
        extensions: [
          {
            afterToolCall(ev: any, state: Record<string, any>) {
              (state.afterTools ??= []).push(ev.toolName);
              return undefined;
            },
            onStop(ev: any, state: Record<string, any>) {
              state.stopSeen = ev.stopCount + 1;
              if (ev.stopCount >= ev.maxStops) state.rolledBack = true;
              return { block: true, reason: "仍未通过" };
            },
          },
        ],
      });
      // 再建一个未使用的 harness，确认 stateByHook 按 afterToolCall / onStop 精准绑定回 h1.state
      const h2 = createHarness({ extensions: [] });
      h2.state.wrong = true;

      await agentLoop({
        tools: [readTool],
        input: [{ role: "user", content: "读取 src/price.js，说明 formatMoney 接收什么单位的金额。" }],
        afterToolCall: h1.afterToolCall,
        onStop: h1.onStop,
        maxStops: 1,
      });
    }
  `);
  const out = await runLessonInPool({
    mode: 'run',
    js,
    exports: ['main'],
    provides: ['readTool', 'createHarness', 'agentLoop'],
    course: 'agent-harness',
    timeMs: 3000,
  });
  assert.equal(out.mode, 'run');
  if (out.mode !== 'run') return;
  assert.equal(out.error, null);
  const modelSteps = out.trace.filter((s) => s.kind === 'model');
  assert.equal(modelSteps.length, 3);
  assert.deepEqual(modelSteps[0].harnessState, { afterTools: ['read'] });
  assert.deepEqual(modelSteps[1].harnessState, { afterTools: ['read'], stopSeen: 1 });
  assert.deepEqual(modelSteps[2].harnessState, { afterTools: ['read'], stopSeen: 2, rolledBack: true });
});

test('agent-harness 的 scoped roundStep 与 harnessState 在嵌套子 Agent 和并行循环下互不串位', async () => {
  const nestedJs = compile(`
    async function main() {
      const parentH = createHarness({
        extensions: [
          {
            beforeToolCall(call: any, state: Record<string, any>) {
              (state.parentCalls ??= []).push(call.toolName);
              return undefined;
            },
          },
        ],
      });
      const spawnAgent = {
        name: "spawn_agent",
        description: "spawn sub-agent",
        parameters: { type: "object", properties: { role: { type: "string" }, task: { type: "string" } }, required: ["task"] },
        async execute(args: { role?: string; task: string }) {
          const child = await agentLoop({
            tools: [readTool],
            input: [{ role: "user", content: args.task }],
            role: args.role,
          });
          parentH.state.spawnDone = true;
          return child.text;
        },
      };
      await agentLoop({
        tools: [spawnAgent],
        input: [{ role: "user", content: "派 explorer 检查 src/price.js 并汇报。" }],
        beforeToolCall: parentH.beforeToolCall,
      });
    }
  `);
  const nested = await runLessonInPool({
    mode: 'run',
    js: nestedJs,
    exports: ['main'],
    provides: ['readTool', 'createHarness', 'agentLoop'],
    course: 'agent-harness',
    timeMs: 3000,
  });
  assert.equal(nested.mode, 'run');
  if (nested.mode !== 'run') return;
  assert.equal(nested.error, null);
  const parentSteps = nested.trace.filter((s) => s.kind === 'model' && !s.parentCallId);
  const childSteps = nested.trace.filter((s) => s.kind === 'model' && !!s.parentCallId);
  assert.equal(parentSteps.length, 2);
  assert.equal(childSteps.length, 2);
  assert.deepEqual(parentSteps[0].harnessState, { parentCalls: ['spawn_agent'], spawnDone: true });
  assert.deepEqual(parentSteps[1].harnessState, { parentCalls: ['spawn_agent'], spawnDone: true });
  assert.ok(childSteps.every((s) => s.harnessState === undefined && s.agentRole === 'explorer'));

  const parallelJs = compile(`
    async function main() {
      const hA = createHarness({
        extensions: [{ transformContext(input: any[], state: Record<string, any>) { state.owner = "A"; return input; } }],
      });
      const hB = createHarness({
        extensions: [{ transformContext(input: any[], state: Record<string, any>) { state.owner = "B"; return input; } }],
      });
      await Promise.all([
        agentLoop({
          agentId: "loop-a",
          tools: [readTool],
          input: [{ role: "user", content: "检查 src/price.js 的导出函数并汇报。" }],
          transformContext: hA.transformContext,
        }),
        agentLoop({
          agentId: "loop-b",
          tools: [readTool],
          input: [{ role: "user", content: "检查 src/tax.js 的导出函数并汇报。" }],
          transformContext: hB.transformContext,
        }),
      ]);
    }
  `);
  const parallel = await runLessonInPool({
    mode: 'run',
    js: parallelJs,
    exports: ['main'],
    provides: ['readTool', 'createHarness', 'agentLoop'],
    course: 'agent-harness',
    timeMs: 3000,
  });
  assert.equal(parallel.mode, 'run');
  if (parallel.mode !== 'run') return;
  assert.equal(parallel.error, null);
  const stepsA = parallel.trace.filter((s) => s.kind === 'model' && s.agentId === 'loop-a');
  const stepsB = parallel.trace.filter((s) => s.kind === 'model' && s.agentId === 'loop-b');
  assert.equal(stepsA.length, 2);
  assert.equal(stepsB.length, 2);
  assert.ok(stepsA.every((s) => s.harnessState?.owner === 'A'));
  assert.ok(stepsB.every((s) => s.harnessState?.owner === 'B'));
});

test('agent-harness 沙箱与宿主对同一对请求计算出的 sharedPrefixBytes 完全一致', async () => {
  const toolRead = {
    type: 'function',
    name: 'read',
    description: '读取文件内容',
    parameters: { type: 'object', properties: { path: { type: 'string' } }, required: ['path'] },
  };
  const toolWrite = {
    type: 'function',
    name: 'write',
    description: '写入文件',
    parameters: { type: 'object', properties: { path: { type: 'string' }, content: { type: 'string' } }, required: ['path', 'content'] },
  };
  const pairs: [Record<string, unknown>, Record<string, unknown>][] = [
    [
      { instructions: '你是计费助手🚀', tools: [toolRead, toolWrite], input: [{ role: 'user', content: '查价格' }] },
      { instructions: '你是计费助手🚀', tools: [toolRead, toolWrite], input: [{ content: '查价格', role: 'user' }] },
    ],
    [
      { instructions: '系统提示 10:01', tools: [toolRead], input: [{ role: 'user', content: 'hi' }] },
      { instructions: '系统提示 10:02', tools: [toolRead], input: [{ role: 'user', content: 'hi' }] },
    ],
    [
      { instructions: '固定提示', tools: [toolRead, toolWrite], input: [{ role: 'user', content: 'hi' }] },
      { instructions: '固定提示', tools: [toolRead], input: [{ role: 'user', content: 'hi' }] },
    ],
    [
      { instructions: '固定提示', tools: [toolRead], input: [{ role: 'user', content: 'a' }] },
      { instructions: '固定提示', tools: [toolRead], input: [{ role: 'user', content: 'a' }, { role: 'assistant', content: 'b' }] },
    ],
  ];

  // 1. 沙箱 checkKit.sharedPrefixBytes 与宿主 sharedPrefixBytes 逐对完全一致
  const expected = pairs.map(([a, b]) => sharedPrefixBytes(a, b));
  const checkSrc = `async (ctx) => {
    const pairs = ${JSON.stringify(pairs)};
    const expected = ${JSON.stringify(expected)};
    ctx.expect(typeof ctx.course.sharedPrefixBytes === 'function', '缺少 ctx.course.sharedPrefixBytes');
    for (let i = 0; i < pairs.length; i++) {
      const got = ctx.course.sharedPrefixBytes(pairs[i][0], pairs[i][1]);
      ctx.expect(got === expected[i], '第 ' + i + ' 对不一致：guest=' + got + ' host=' + expected[i]);
    }
  }`;
  const submitOut = await runLessonInPool({
    mode: 'submit',
    js: compile('async function main() {}'),
    exports: ['main'],
    provides: [],
    course: 'agent-harness',
    checks: [{ label: 'guest 与 host 一致', src: checkSrc }],
    timeMs: 3000,
  });
  assert.equal(submitOut.mode, 'submit');
  if (submitOut.mode !== 'submit') return;
  assert.equal(submitOut.results[0].ok, true, submitOut.results[0].error?.message);

  // 2. 实际运行多轮与并行 Agent，轨迹上沙箱写入的 step.sharedPrefixBytes 与宿主 groupTrace 完全一致
  const parallelJs = compile(`
    async function main() {
      await Promise.all([
        agentLoop({
          agentId: "a",
          instructions: "固定指令 A",
          tools: [readTool],
          input: [{ role: "user", content: "检查 src/price.js 的导出函数并汇报。" }],
        }),
        agentLoop({
          agentId: "b",
          instructions: "固定指令 B",
          tools: [readTool],
          input: [{ role: "user", content: "检查 src/tax.js 的导出函数并汇报。" }],
        }),
      ]);
    }
  `);
  const runOut = await runLessonInPool({
    mode: 'run',
    js: parallelJs,
    exports: ['main'],
    provides: ['readTool', 'agentLoop'],
    course: 'agent-harness',
    timeMs: 3000,
  });
  assert.equal(runOut.mode, 'run');
  if (runOut.mode !== 'run') return;
  assert.equal(runOut.error, null);
  const grouped = groupTrace(runOut.trace).filter((e): e is TraceRound => e.kind === 'round');
  assert.equal(grouped.length, 4);
  for (const r of grouped) {
    const step = r.attempts[r.attempts.length - 1];
    assert.equal(step.sharedPrefixBytes, r.sharedPrefixBytes, `agent=${r.agentId} round=${r.n} 的沙箱与宿主值不一致`);
  }
  const roundsA = grouped.filter((r) => r.agentId === 'a');
  const roundsB = grouped.filter((r) => r.agentId === 'b');
  assert.equal(roundsA[0].sharedPrefixBytes, undefined);
  assert.equal(roundsB[0].sharedPrefixBytes, undefined);
  assert.ok((roundsA[1].sharedPrefixBytes ?? 0) > 0);
  assert.ok((roundsB[1].sharedPrefixBytes ?? 0) > 0);
});

test('agent-harness 的 agentLoop 通过 onResponse 上报每轮 usage 与 sharedPrefixBytes，且回调内 abort 立刻中止', async () => {
  const js = compile(`
    async function main() {
      const seen: any[] = [];
      const spawn = {
        name: "spawn_agent",
        description: "spawn",
        parameters: { type: "object", properties: { role: { type: "string" }, task: { type: "string" } }, required: ["task"] },
        async execute(args: { role?: string; task: string }) {
          const child = await agentLoop({
            tools: [readTool],
            input: [{ role: "user", content: args.task }],
            role: args.role || "explorer",
            onResponse: (info: any) => seen.push({ agentId: info.agentId, role: info.role, turn: info.turn, usage: info.usage, sharedPrefixBytes: info.sharedPrefixBytes }),
          });
          return child.text;
        },
      };
      await agentLoop({
        tools: [spawn],
        input: [{ role: "user", content: "派 explorer 检查 src/price.js 并汇报。" }],
        onResponse: (info: any) => seen.push({ agentId: info.agentId, role: info.role, turn: info.turn, usage: info.usage, sharedPrefixBytes: info.sharedPrefixBytes }),
      });

      const controller = new AbortController();
      let toolRan = false;
      const probeRead = { ...readTool, execute(args: any) { toolRan = true; return readTool.execute(args); } };
      let abortedName = "";
      try {
        await agentLoop({
          tools: [probeRead],
          input: [{ role: "user", content: "检查 src/price.js 的导出函数并汇报。" }],
          signal: controller.signal,
          onResponse() { controller.abort(); },
        });
      } catch (err: any) {
        abortedName = err?.name || "";
      }
      console.log(JSON.stringify({ seen, toolRan, abortedName }));
    }
  `);
  const out = await runLessonInPool({
    mode: 'run',
    js,
    exports: ['main'],
    provides: ['readTool', 'agentLoop'],
    course: 'agent-harness',
    timeMs: 3000,
  });
  assert.equal(out.mode, 'run');
  if (out.mode !== 'run') return;
  assert.equal(out.error, null);
  const actual = JSON.parse(out.logs.at(-1)!.t);
  assert.equal(actual.seen.length, 4);
  const modelSteps = out.trace.filter((s) => s.kind === 'model').slice(0, 4);
  for (let i = 0; i < 4; i++) {
    const u = actual.seen[i].usage;
    assert.ok(u && u.input_tokens > 0 && u.output_tokens > 0 && u.total_tokens === u.input_tokens + u.output_tokens);
    assert.equal(actual.seen[i].sharedPrefixBytes, modelSteps[i].sharedPrefixBytes);
  }
  assert.ok(actual.seen.some((s: { role?: string; sharedPrefixBytes?: number }) => s.role === 'explorer' && typeof s.sharedPrefixBytes === 'number' && s.sharedPrefixBytes > 0));
  assert.equal(actual.abortedName, 'AbortError');
  assert.equal(actual.toolRan, false, 'onResponse 内触发 abort 后不应执行本轮工具调用');
});

test('agent-harness 的 createHarness 按注册顺序收集扩展自带的 tools，且 buildSystemPrompt 使用 mini-harness 身份', async () => {
  const js = compile(`
    async function main() {
      const toolA = { name: "ext_a", description: "A", parameters: { type: "object", properties: {} }, execute: () => "a" };
      const toolB = { name: "ext_b", description: "B", parameters: { type: "object", properties: {} }, execute: () => "b" };
      const toolC = { name: "ext_c", description: "C", parameters: { type: "object", properties: {} }, execute: () => "c" };
      const empty = createHarness({ extensions: [{}] });
      const h = createHarness({
        extensions: [
          { tools: [toolA, toolB] },
          { beforeToolCall() { return undefined; } },
          { tools: [toolC] },
        ],
      });
      const prompt = buildSystemPrompt(h.tools, "/workspace/billing");
      console.log(JSON.stringify({
        emptyLen: empty.tools.length,
        names: h.tools.map((t: any) => t.name),
        hasMiniHarness: prompt.includes("mini-harness"),
        hasMiniPi: prompt.includes("mini pi"),
      }));
    }
  `);
  const out = await runLessonInPool({
    mode: 'run',
    js,
    exports: ['main'],
    provides: ['createHarness', 'buildSystemPrompt'],
    course: 'agent-harness',
    timeMs: 3000,
  });
  assert.equal(out.mode, 'run');
  if (out.mode !== 'run') return;
  assert.equal(out.error, null);
  const actual = JSON.parse(out.logs.at(-1)!.t);
  assert.equal(actual.emptyLen, 0);
  assert.deepEqual(actual.names, ['ext_a', 'ext_b', 'ext_c']);
  assert.equal(actual.hasMiniHarness, true);
  assert.equal(actual.hasMiniPi, false);

  const course = courseData['agent-harness'];
  // 运行时支持 ext.tools（spec 要求），但没有一课讲到或用到它，卡片上不展示，免得学员看到没学过的代码
  for (const id of course.order) {
    const harnessCard = providedPreviews(course.lessons[id]).find((p) => p.name === 'createHarness')?.code ?? '';
    assert.doesNotMatch(harnessCard, /ext\??\.tools|state, tools/, `${id} 的 createHarness 卡片不应展示 ext.tools`);
  }
  const lsCard = providedPreviews(course.lessons['spawn-agent']).find((p) => p.name === 'lsTool')?.code ?? '';
  assert.match(lsCard, /第 1\.1 课/);
  const grepCard = providedPreviews(course.lessons['spawn-agent']).find((p) => p.name === 'grepTool')?.code ?? '';
  assert.match(grepCard, /第 1\.3 课/);
  assert.doesNotMatch(grepCard, /grepFiles/);
  const testRunnerCard = providedPreviews(course.lessons['overlay-worktree']).find((p) => p.name === 'runProjectTests')?.code ?? '';
  assert.match(testRunnerCard, /\.test\.js/);
  assert.doesNotMatch(testRunnerCard, /return \{ pass: 0, fail: 0, total: 0, output: "" \}/);
  const promptCard = providedPreviews(course.lessons['mini-harness']).find((p) => p.name === 'buildSystemPrompt')?.code ?? '';
  assert.match(promptCard, /mini-harness/);
  assert.doesNotMatch(promptCard, /mini pi/);
  const loopE3Card = providedPreviews(course.lessons['harness-eval']).find((p) => p.name === 'agentLoop')?.code ?? '';
  assert.doesNotMatch(loopE3Card, /\bscope\.agentId\b|\broundStep\b/);
  assert.match(loopE3Card, /const req = \{/);
  assert.match(loopE3Card, /\bconst agentId =/);
  assert.match(loopE3Card, /\bconst usage =/);
});

test('agent-harness 4.4 和 7.1 实际运行的 Harness 页签轮次从 1 开始严格连续', async () => {
  const course = courseData['agent-harness'];
  const l44 = course.lessons['compaction-state'];
  const out44 = await run(l44, referenceOf(l44));
  assert.equal(out44.mode, 'run');
  if (out44.mode !== 'run') return;
  assert.equal(out44.error, null);
  const snaps44 = harnessSnapshots(out44.trace);
  assert.ok(snaps44.length >= 3, `4.4 应至少有 3 轮快照，实际 ${snaps44.length}`);
  assert.deepEqual(snaps44.map((s) => s.round), snaps44.map((_, i) => i + 1));

  const l71 = course.lessons['mini-harness'];
  const sub71 = await runLessonInPool({
    mode: 'submit',
    js: compile(referenceOf(l71)),
    exports: l71.exports,
    provides: l71.provides,
    course: l71.course,
    hidden: courseHiddenFiles(l71),
    timeMs: 10_000,
    checks: [{ label: 'run-approved', src: 'async (ctx) => { ctx.course.setConfirm(true); await ctx.exp.main(); }' }],
  });
  assert.equal(sub71.mode, 'submit');
  if (sub71.mode !== 'submit') return;
  assert.equal(sub71.results[0].ok, true, sub71.results[0].error?.message);
  const trace71 = sub71.results[0].trace;
  const reviewerSteps = trace71.filter((s) => s.kind === 'model' && s.agentRole === 'reviewer');
  assert.ok(reviewerSteps.length >= 2 && reviewerSteps.every((s) => typeof s.parentAgentId === 'string' && s.parentAgentId.length > 0));
  const snaps71 = harnessSnapshots(trace71);
  assert.ok(snaps71.length >= 6, `7.1 应至少有 6 轮快照，实际 ${snaps71.length}`);
  assert.deepEqual(snaps71.map((s) => s.round), snaps71.map((_, i) => i + 1));
});

const PREVIEW_JS_GLOBALS = new Set([
  'Array', 'Boolean', 'Date', 'Error', 'Function', 'JSON', 'Map', 'Math', 'Number', 'Object', 'Promise', 'RegExp', 'Set', 'String', 'Symbol', 'URL', 'URLSearchParams',
  'AbortController', 'AbortSignal', 'TextEncoder', 'TextDecoder', 'Uint8Array', 'Int32Array', 'BigInt', 'WeakMap', 'WeakSet', 'Proxy', 'Reflect',
  'console', 'fetch', 'setTimeout', 'clearTimeout', 'setInterval', 'clearInterval', 'queueMicrotask', 'structuredClone',
  'parseInt', 'parseFloat', 'isNaN', 'isFinite', 'Infinity', 'NaN', 'undefined', 'globalThis', 'process', 'Buffer', 'require',
  'encodeURIComponent', 'decodeURIComponent', 'encodeURI', 'decodeURI', 'atob', 'btoa',
]);

function collectFreeIdentifiers(code: string): string[] {
  const sf = ts.createSourceFile('preview.ts', code, ts.ScriptTarget.Latest, true);
  const scopes: Set<string>[] = [new Set()];
  const free = new Set<string>();

  const declareBinding = (name: ts.BindingName, scope: Set<string>) => {
    if (ts.isIdentifier(name)) scope.add(name.text);
    else if (ts.isObjectBindingPattern(name) || ts.isArrayBindingPattern(name)) {
      for (const el of name.elements) if (ts.isBindingElement(el)) declareBinding(el.name, scope);
    }
  };

  const hoistDecls = (node: ts.Node, scope: Set<string>) => {
    ts.forEachChild(node, (child) => {
      if (ts.isFunctionDeclaration(child) && child.name) scope.add(child.name.text);
      else if (ts.isClassDeclaration(child) && child.name) scope.add(child.name.text);
      else if (ts.isVariableStatement(child)) {
        for (const d of child.declarationList.declarations) declareBinding(d.name, scope);
      } else if (ts.isImportDeclaration(child) && child.importClause) {
        if (child.importClause.name) scope.add(child.importClause.name.text);
        if (child.importClause.namedBindings) {
          if (ts.isNamespaceImport(child.importClause.namedBindings)) scope.add(child.importClause.namedBindings.name.text);
          else child.importClause.namedBindings.elements.forEach((e) => scope.add(e.name.text));
        }
      }
    });
  };

  const isBound = (id: string) => PREVIEW_JS_GLOBALS.has(id) || scopes.some((s) => s.has(id));

  const walk = (node: ts.Node) => {
    if (ts.isTypeNode(node) || ts.isInterfaceDeclaration(node) || ts.isTypeAliasDeclaration(node) || ts.isTypeParameterDeclaration(node)) return;
    if (ts.isSourceFile(node)) {
      hoistDecls(node, scopes[0]);
      ts.forEachChild(node, walk);
      return;
    }
    if (ts.isBlock(node)) {
      const s = new Set<string>();
      hoistDecls(node, s);
      scopes.push(s);
      ts.forEachChild(node, walk);
      scopes.pop();
      return;
    }
    if (ts.isFunctionLike(node)) {
      const s = new Set<string>();
      if ('name' in node && node.name && ts.isIdentifier(node.name)) s.add(node.name.text);
      for (const p of node.parameters) declareBinding(p.name, s);
      const body = 'body' in node ? node.body : undefined;
      if (body && ts.isBlock(body)) hoistDecls(body, s);
      scopes.push(s);
      for (const p of node.parameters) if (p.initializer) walk(p.initializer);
      if (body) walk(body);
      scopes.pop();
      return;
    }
    if (ts.isCatchClause(node)) {
      const s = new Set<string>();
      if (node.variableDeclaration) declareBinding(node.variableDeclaration.name, s);
      scopes.push(s);
      walk(node.block);
      scopes.pop();
      return;
    }
    if (ts.isForStatement(node) || ts.isForOfStatement(node) || ts.isForInStatement(node)) {
      const s = new Set<string>();
      if (node.initializer && ts.isVariableDeclarationList(node.initializer)) {
        for (const d of node.initializer.declarations) declareBinding(d.name, s);
      }
      scopes.push(s);
      ts.forEachChild(node, walk);
      scopes.pop();
      return;
    }
    if (ts.isVariableDeclaration(node)) {
      if (node.initializer) walk(node.initializer);
      return;
    }
    if (ts.isPropertyAssignment(node)) {
      if (ts.isComputedPropertyName(node.name)) walk(node.name.expression);
      walk(node.initializer);
      return;
    }
    if (ts.isShorthandPropertyAssignment(node)) {
      if (!isBound(node.name.text)) free.add(node.name.text);
      return;
    }
    if (ts.isPropertyAccessExpression(node)) {
      walk(node.expression);
      return;
    }
    if (ts.isLabeledStatement(node)) {
      walk(node.statement);
      return;
    }
    if (ts.isBreakOrContinueStatement(node)) return;
    if (ts.isIdentifier(node)) {
      if (!isBound(node.text)) free.add(node.text);
      return;
    }
    ts.forEachChild(node, walk);
  };

  walk(sf);
  return [...free].sort();
}

test('门禁：全部课程学员代码调用 fs/path/z 必须显式 import，且 // 已提供：注释不与 import 重复', () => {
  for (const course of Object.values(courseData)) {
    for (const id of course.order) {
      const lesson = course.lessons[id];
      for (const [kind, code] of [['starter', lesson.starter], ['reference', referenceOf(lesson)]] as const) {
        const sf = ts.createSourceFile(`${lesson.id}.${kind}.ts`, code, ts.ScriptTarget.Latest, true);
        const imported = new Set<string>();
        const declared = new Set<string>();
        const usedRoots = new Set<string>();
        const visit = (n: ts.Node) => {
          if (ts.isImportDeclaration(n) && n.importClause) {
            if (n.importClause.name) imported.add(n.importClause.name.text);
            if (n.importClause.namedBindings) {
              if (ts.isNamespaceImport(n.importClause.namedBindings)) imported.add(n.importClause.namedBindings.name.text);
              else n.importClause.namedBindings.elements.forEach((e) => imported.add(e.name.text));
            }
          }
          if (ts.isVariableDeclaration(n) && ts.isIdentifier(n.name)) declared.add(n.name.text);
          if (ts.isParameter(n) && ts.isIdentifier(n.name)) declared.add(n.name.text);
          if (ts.isPropertyAccessExpression(n) && ts.isIdentifier(n.expression)) usedRoots.add(n.expression.text);
          ts.forEachChild(n, visit);
        };
        visit(sf);
        for (const req of ['fs', 'path', 'z']) {
          if (usedRoots.has(req) && !declared.has(req)) {
            assert.ok(imported.has(req), `${course.id} ${lesson.num} (${lesson.id}) ${kind} 使用了 ${req} 却缺少显式 import`);
          }
        }
        for (const line of code.split('\n')) {
          if (!line.trim().startsWith('// 已提供：')) continue;
          const names = line.replace(/^.*已提供：/, '').split(/[、，,\s]+/).filter(Boolean);
          for (const name of names) {
            assert.ok(!imported.has(name), `${course.id} ${lesson.num} (${lesson.id}) ${kind} 已 import ${name}，不应重复写在「${line.trim()}」`);
          }
        }
      }
    }
  }
});

test('门禁：已提供函数预览卡片无未声明自由变量、跨课课号准确且 agent-harness 不沿用 mini pi 人设', () => {
  for (const courseId of ['coding-agent', 'agent-harness'] as const) {
    const course = courseData[courseId];
    const allowed = new Set<string>(['client', 'fs', 'path', 'z', 'OpenAI', 'streamResponse', 'runCommand']);
    for (const id of course.order) {
      for (const name of course.lessons[id].provides) allowed.add(name);
    }
    for (const id of course.order) {
      const lesson = course.lessons[id];
      for (const p of providedPreviews(lesson)) {
        if (!p.code) continue;
        const unknown = collectFreeIdentifiers(p.code).filter((ident) => !allowed.has(ident));
        assert.deepEqual(unknown, [], `${courseId} ${lesson.num} 的 ${p.name} 预览卡片引用了未声明标识符：${unknown.join(', ')}`);
        if (courseId === 'agent-harness') {
          assert.doesNotMatch(p.code, /mini pi/i, `agent-harness ${lesson.num} 的 ${p.name} 预览卡片不应沿用 mini pi 文案`);
        }
      }
    }
  }

  // 核对 agent-harness 基础工具预览指向的 coding-agent 课号与实际目录完全一致
  const coding = courseData['coding-agent'].lessons;
  const expectedRefs: Record<string, string> = {
    lsTool: coding['ls-tool'].num,
    readTool: coding['read-range'].num,
    grepTool: coding['grep-tool'].num,
    writeTool: coding['write-tool'].num,
    editTool: coding['multi-edit'].num,
    bashTool: coding['bash-timeout'].num,
  };
  const harness = courseData['agent-harness'];
  for (const [toolName, expectedNum] of Object.entries(expectedRefs)) {
    const owner = harness.order.map((id) => harness.lessons[id]).find((l) => l.provides.includes(toolName as ProvidedName));
    assert.ok(owner, `应至少有一节 agent-harness 课提供 ${toolName}`);
    const card = providedPreviews(owner).find((p) => p.name === toolName);
    assert.ok(card?.code?.includes(`第 ${expectedNum} 课`), `agent-harness 的 ${toolName} 预览应指向 coding-agent 第 ${expectedNum} 课`);
  }
});

test('门禁：全课程 modelTip 规范、harnessTab 开启一致性且旧课不开启 Harness 页签', () => {
  for (const course of Object.values(courseData)) {
    for (const id of course.order) {
      const l = course.lessons[id];
      assert.doesNotMatch([...l.body, l.after ?? ''].join(''), /关掉顶栏/, `${course.id} ${l.num} 的正文不应引导学员关掉顶栏真实模型开关`);
      if (l.modelTip) {
        assert.match(l.modelTip.why, /^[^<]{10,120}。$/, `${course.id} ${l.num} 的 modelTip.why 应为不含 HTML 的一句话`);
      }
      if (course.id !== 'agent-harness') {
        assert.ok(!l.harnessTab, `旧课程 ${course.id} ${l.num} 不应开启 harnessTab`);
      }
    }
  }

  const harness = courseData['agent-harness'];
  const expectedTips = ['1.2', '1.4', '2.4', '4.1', '4.2', '5.2', '5.3', '6.1', '6.2', '6.3', '7.1', 'E1', 'E2', 'E3', 'E4'];
  const actualTips = harness.order.map((id) => harness.lessons[id]).filter((l) => l.modelTip).map((l) => l.num);
  for (const num of expectedTips) {
    assert.ok(actualTips.includes(num), `agent-harness ${num} 应配置 modelTip`);
  }

  const harnessTabIntroIndex = harness.order.indexOf('plan-mode');
  for (let i = harnessTabIntroIndex; i < harness.order.length; i++) {
    const l = harness.lessons[harness.order[i]];
    const ref = referenceOf(l);
    const writesPanelState = /\b(?:harness\.)?state\.(mode|plan|loadedSkills|overlays|merge)\b/.test(ref);
    if (writesPanelState) {
      assert.equal(l.harnessTab, true, `agent-harness ${l.num} (${l.id}) 写入了 Harness 面板展示字段，必须开启 harnessTab: true`);
    }
  }
});

test('门禁：旧课程真实轨迹不泄漏 sharedPrefixBytes，且全部开启 harnessTab 的课时轮次从 1 严格连续', async () => {
  // 1. 旧课程 build-agent & coding-agent（含 summarize 插入对话）经 groupTrace 后不应出现 sharedPrefixBytes
  const b01 = courseData['build-agent'].lessons['first-call'];
  const bOut = await run(b01, referenceOf(b01));
  assert.equal(bOut.mode, 'run');
  if (bOut.mode === 'run') {
    assert.equal(bOut.error, null);
    for (const entry of groupTrace(bOut.trace)) {
      if (entry.kind === 'round') {
        assert.equal(entry.sharedPrefixBytes, undefined, 'build-agent 轨迹不应计算 sharedPrefixBytes');
      }
    }
  }

  const c43 = courseData['coding-agent'].lessons['compaction'];
  const cOut = await run(c43, referenceOf(c43));
  assert.equal(cOut.mode, 'run');
  if (cOut.mode === 'run') {
    assert.equal(cOut.error, null);
    for (const entry of groupTrace(cOut.trace)) {
      if (entry.kind === 'round') {
        assert.equal(entry.sharedPrefixBytes, undefined, 'coding-agent 含 summarize 的轨迹不应计算 sharedPrefixBytes');
      }
    }
  }

  // 2. 全部开启 harnessTab 的 agent-harness 课时：参考实现运行后 Harness 轮次严格为 1..N
  const harness = courseData['agent-harness'];
  const harnessTabLessons = harness.order.map((id) => harness.lessons[id]).filter((l) => l.harnessTab);
  await Promise.all(
    harnessTabLessons.map(async (l) => {
      const sub = await runLessonInPool({
        mode: 'submit',
        js: compile(referenceOf(l)),
        exports: l.exports,
        provides: l.provides,
        course: l.course,
        hidden: courseHiddenFiles(l),
        timeMs: 10_000,
        checks: [{ label: 'run-ref', src: 'async (ctx) => { ctx.course?.setConfirm?.(true); await ctx.exp.main(); }' }],
      });
      assert.equal(sub.mode, 'submit');
      if (sub.mode !== 'submit') return;
      assert.equal(sub.results[0].ok, true, `${l.num} (${l.id}) 参考运行失败：${sub.results[0].error?.message}`);
      const snaps = harnessSnapshots(sub.results[0].trace);
      assert.ok(snaps.length >= 1, `${l.num} (${l.id}) 开启了 harnessTab，运行后应产出至少 1 轮快照`);
      assert.deepEqual(
        snaps.map((s) => s.round),
        snaps.map((_, i) => i + 1),
        `${l.num} (${l.id}) 的 Harness 页签轮次编号应从 1 连续递增`,
      );
    }),
  );
});

test('门禁：章节 goal 一句话说清问题，不超过 35 字、不带句末标点；每章第一课开头完整显示，其余课时只给悬停入口', () => {
  for (const course of Object.values(courseData)) {
    for (const chapter of course.chapters) {
      const where = `${course.id} 第 ${chapter.n} 章`;
      // 英文单词和数字按一个字算，空格不计，和目录页一行的视觉长度大致对应
      const size = [...chapter.goal.replace(/[A-Za-z0-9][A-Za-z0-9.-]*/g, 'W').replace(/\s/g, '')].length;
      assert.ok(size <= 35, `${where} 的 goal 超过 35 字（${size}）：${chapter.goal}`);
      assert.ok(!/[。.！？!?]$/.test(chapter.goal), `${where} 的 goal 不要带句末标点：${chapter.goal}`);
    }
    const numbered = course.chapters.filter((ch) => typeof ch.n === 'number');
    const capstone = numbered[numbered.length - 1];
    for (const chapter of course.chapters) {
      const ids = chapter.lessons.flatMap(([, , id]) => (id ? [id] : []));
      ids.forEach((id, i) => {
        const shown = chapterProblemFor(course.chapters, id);
        const expected = typeof chapter.n === 'number' && chapter !== capstone ? { text: chapter.goal, first: i === 0 } : null;
        assert.deepEqual(shown, expected, `${course.id} ${id}：章节问题显示不对`);
      });
    }
  }
});

test('overlay 工作区里 bash 的 ls、npm test、git status 能看到整个项目', async () => {
  const course = courseData['agent-harness'];
  const probeMain = `async function main() {
  const overlay = createOverlayFs(readProjectFiles());
  overlay.writeFileSync("src/price.js", overlay.readFileSync("src/price.js") + "\\n// changed\\n");
  const bash = createTools(overlay).find((t) => t.name === "bash");
  for (const c of ["ls", "npm test", "git status --short"]) console.log("$ " + c + "\\n" + (await bash.execute({ command: c })));
}`;
  const check = async (label: string, lesson: Lesson, source: string) => {
    const out = await run(lesson, source);
    assert.equal(out.mode, 'run');
    const text = (out as Extract<RunOutcome, { mode: 'run' }>).logs.map((l) => l.t).join('');
    assert.match(text, /\$ ls\n[^$]*\bsrc\b/, `${label}：overlay 根目录 ls 应该列出 src，实际：\n${text}`);
    assert.match(text, /ℹ pass [1-9]/, `${label}：overlay 里 npm test 应该跑到测试，实际：\n${text}`);
    assert.match(text, /\$ git status --short\n M src\/price\.js\n?$/, `${label}：git status 只应该列出改过的 src/price.js，实际：\n${text}`);
  };
  // 平台提供的 createOverlayFs（6.2 起使用）
  const e3 = course.lessons['harness-eval'];
  await check('平台提供的 createOverlayFs', e3, probeMain);
  // 6.1 参考实现里的 createOverlayFs
  const l61 = course.lessons['overlay-worktree'];
  await check('6.1 参考实现', l61, referenceOf(l61).replace('async function main()', 'async function originalMain()') + '\n' + probeMain);
});

test('绝对路径也能触发路径相关钩子：1.1/1.2/7.1/E3 与平台提供版 moduleTests', async () => {
  const course = courseData['agent-harness'];

  // 1. E3 createEvalHarness 的 overlayModuleTests：传入 /workspace/billing/src/price.js 时应跑对应单测
  const e3 = course.lessons['harness-eval'];
  const e3Probe = `
async function main() {
  const base = readEvalBase();
  const overlay = createOverlayFs(base);
  const broken = base["src/price.js"].replace("return Math.round(cents * (1 - rate));", "return Math.round(cents * rate);");
  overlay.writeFileSync("/workspace/billing/src/price.js", broken);
  const harness = createEvalHarness(overlay);
  const bad = await harness.afterToolCall({
    toolName: "edit",
    input: { path: "/workspace/billing/src/price.js" },
    output: "ok",
    isError: false,
  });
  overlay.writeFileSync("/workspace/billing/src/price.js", base["src/price.js"]);
  const good = await harness.afterToolCall({
    toolName: "write",
    input: { path: "/workspace/billing/src/price.js" },
    output: "ok",
    isError: false,
  });
  console.log(JSON.stringify({ bad, good }));
}`;
  const e3Out = await runLessonInPool({
    mode: 'run',
    js: compile(referenceOf(e3).replace('async function main()', 'async function originalMain()') + '\n' + e3Probe),
    exports: ['main'],
    provides: e3.provides,
    course: 'agent-harness',
    hidden: courseHiddenFiles(e3),
    timeMs: 5000,
  });
  assert.equal(e3Out.mode, 'run');
  if (e3Out.mode === 'run') {
    assert.equal(e3Out.error, null);
    const { bad, good } = JSON.parse(e3Out.logs.map((l) => l.t).join(''));
    assert.equal(bad?.isError, true, `E3 绝对路径改坏后应返回 isError=true：${JSON.stringify(bad)}`);
    assert.match(String(bad?.output), /test\/price\.test\.js/);
    assert.equal(good?.isError, false, `E3 绝对路径通过后应返回 isError=false：${JSON.stringify(good)}`);
    assert.match(String(good?.output), /test\/price\.test\.js/);
  }

  // 2. 1.1 findTestFile 与 moduleTests：支持 /workspace/billing/src/price.js 与 /workspace/billing/test/price.test.js
  const l11 = course.lessons['module-tests'];
  const l11Sub = await runLessonInPool({
    mode: 'submit',
    js: compile(referenceOf(l11)),
    exports: l11.exports,
    provides: l11.provides,
    course: 'agent-harness',
    hidden: courseHiddenFiles(l11),
    timeMs: 5000,
    checks: [
      {
        label: '1.1 绝对路径命中模块测试',
        src: `async (ctx) => {
          ctx.expect(ctx.exp.findTestFile('/workspace/billing/src/price.js') === 'test/price.test.js', 'src 绝对路径未命中');
          ctx.expect(ctx.exp.findTestFile('/workspace/billing/test/price.test.js') === 'test/price.test.js', 'test 绝对路径未命中');
          ctx.expect(ctx.exp.findTestFile('/tmp/src/price.js') === null, '项目外路径不应命中');
          const res = await ctx.exp.moduleTests.afterToolCall({
            toolName: 'edit',
            input: { path: '/workspace/billing/src/price.js' },
            output: 'edited',
            isError: false,
          });
          ctx.expect(res && res.isError === false && String(res.output).includes('test/price.test.js'), '1.1 afterToolCall 未触发：' + JSON.stringify(res));
        }`,
      },
    ],
  });
  assert.equal(l11Sub.mode, 'submit');
  if (l11Sub.mode === 'submit') assert.equal(l11Sub.results[0].ok, true, l11Sub.results[0].error?.message);

  // 3. 1.2 内的 moduleTests：绝对路径触发测试
  const l12 = course.lessons['stop-gate'];
  const l12Probe = `
async function main() {
  const res = await moduleTests.afterToolCall({
    toolName: "edit",
    input: { path: "/workspace/billing/src/price.js" },
    output: "edited",
    isError: false,
  });
  console.log(JSON.stringify(res));
}`;
  const l12Out = await runLessonInPool({
    mode: 'run',
    js: compile(referenceOf(l12).replace('async function main()', 'async function originalMain()') + '\n' + l12Probe),
    exports: ['main'],
    provides: l12.provides,
    course: 'agent-harness',
    hidden: courseHiddenFiles(l12),
    timeMs: 5000,
  });
  assert.equal(l12Out.mode, 'run');
  if (l12Out.mode === 'run') {
    assert.equal(l12Out.error, null);
    const res = JSON.parse(l12Out.logs.map((l) => l.t).join(''));
    assert.equal(res?.isError, false);
    assert.match(String(res?.output), /test\/price\.test\.js/);
  }

  // 4. 7.1 customPolicy 与平台提供版 moduleTests：绝对路径均应生效
  const l71 = course.lessons['mini-harness'];
  const l71Sub = await runLessonInPool({
    mode: 'submit',
    js: compile(referenceOf(l71)),
    exports: l71.exports,
    provides: l71.provides,
    course: 'agent-harness',
    hidden: courseHiddenFiles(l71),
    timeMs: 5000,
    checks: [
      {
        label: '7.1 customPolicy 拦截绝对路径 console.log',
        src: `async (ctx) => {
          const state = { mode: 'build' };
          const verdict = ctx.exp.customPolicy.beforeToolCall(
            { toolName: 'write', input: { path: '/workspace/billing/src/types.js', content: 'console.log(1);' } },
            state,
          );
          ctx.expect(verdict && verdict.block === true && state.policyBlocks === 1, '绝对路径未触发 customPolicy：' + JSON.stringify({ verdict, state }));
        }`,
      },
    ],
  });
  assert.equal(l71Sub.mode, 'submit');
  if (l71Sub.mode === 'submit') assert.equal(l71Sub.results[0].ok, true, l71Sub.results[0].error?.message);

  // 5. 平台提供版 moduleTests（harness/runtime.ts）
  const rtOut = await runLessonInPool({
    mode: 'run',
    js: compile(`async function main() {
      const res = await moduleTests.afterToolCall({
        toolName: "edit",
        input: { path: "/workspace/billing/src/price.js" },
        output: "edited",
        isError: false,
      });
      console.log(JSON.stringify(res));
    }`),
    exports: ['main'],
    provides: ['moduleTests'],
    course: 'agent-harness',
    timeMs: 5000,
  });
  assert.equal(rtOut.mode, 'run');
  if (rtOut.mode === 'run') {
    assert.equal(rtOut.error, null);
    const res = JSON.parse(rtOut.logs.map((l) => l.t).join(''));
    assert.equal(res?.isError, false);
    assert.match(String(res?.output), /test\/price\.test\.js/);
  }
});
});
