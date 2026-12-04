import assert from 'node:assert/strict';
import test from 'node:test';
import {
  EXPECTED_CATALOG_DISTRIBUTION,
  auditConversationalLesson,
  auditConversationalLessons,
  summarizeCatalogDistribution,
} from '../src/lib/project-course/conversation-audit';
import { courseBatches, getBatchLessons, parseBatchId } from '../src/lib/project-course/batches';
import { projectLessons } from '../src/lib/project-course/lessons';
import type { ProjectLesson, SingleRoundConversation } from '../src/lib/project-course/guide';
import type { ProjectSource } from '../src/lib/execution/types';

function makeProject(version: string, main: string): ProjectSource {
  return {
    id: 'business-assistant',
    version,
    entry: 'src/main.ts',
    files: {
      'src/main.ts': main,
      'src/contracts.ts': 'export interface Result { ok: boolean }\n',
    },
  };
}

function makeValidSingleLesson(): ProjectLesson & { conversation: SingleRoundConversation } {
  const starter = makeProject('demo-start-v1', 'export function run() { return { ok: false }; }\n');
  const reference = makeProject('demo-v1', 'export function run(input: string) {\n  if (!input.trim()) throw new Error("empty");\n  return { ok: true };\n}\n');
  return {
    id: 'demo-single',
    title: '演示单轮课时',
    order: 1,
    stage: 'S1',
    version: '2',
    checksVersion: '1',
    status: 'published',
    prerequisites: ['能阅读基础 TypeScript 函数'],
    legacyTopics: [],
    starter,
    reference,
    input: '示例输入',
    sampleOutput: '示例输出',
    check: 'request',
    conversation: {
      mode: 'single-round',
      promptScaffold: 'guided',
      relatedFiles: ['src/contracts.ts'],
      intro: {
        summary: '本课把空输入拦截接入入口函数。',
        scaffoldNotice: {
          text: 'src/contracts.ts 已提供，本课只改 src/main.ts。',
          anchors: [{ target: 'starter', file: 'src/contracts.ts', snippet: 'export interface Result { ok: boolean }' }],
        },
        observe: {
          prompt: '先运行练习起点观察返回值。',
          expectedPhenomenon: '起点只返回 ok: false。',
          anchor: { target: 'starter', file: 'src/main.ts', snippet: 'return { ok: false };' },
        },
      },
      criteria: [
        { id: 'empty', label: '空输入拦截', hint: '补充空输入检查', anyOf: ['空输入', 'input.*trim'] },
        { id: 'ok', label: '返回成功状态', hint: '返回 ok 为 true', anyOf: ['ok.*true', '返回成功'] },
      ],
      referencePrompt: '先检查空输入再返回 ok 为 true。',
      assistant: {
        intentSummary: '已在 src/main.ts 加入空输入拦截并返回成功结果。',
        callouts: [
          {
            anchor: { target: 'reference', file: 'src/main.ts', snippet: 'if (!input.trim()) throw new Error("empty");' },
            text: '空输入在程序入口直接拦截。',
          },
        ],
        nextAction: { kind: 'run-checks', label: '运行验收套件' },
      },
    },
  };
}

test('courseBatches partitions all 110 published projectLessons into B1..B8 without overlap or omission', () => {
  const seen = new Set<string>();
  const batchIds = ['B1', 'B2', 'B3', 'B4', 'B5', 'B6', 'B7', 'B8'] as const;
  for (const id of batchIds) {
    assert.equal(parseBatchId(id.toLowerCase()), id);
    const items = getBatchLessons(id);
    assert.ok(items.length > 0, id);
    for (const lesson of items) {
      assert.equal(seen.has(lesson.id), false, `duplicate lesson ${lesson.id}`);
      seen.add(lesson.id);
    }
  }
  assert.equal(Object.keys(courseBatches).length, 8);
  assert.equal(seen.size, projectLessons.length);
  assert.equal(getBatchLessons('B1').length, 11);
  assert.equal(parseBatchId('B9'), undefined);
});

test('auditConversationalLesson passes a clean lesson and catches violations across Gates 2, 3, 5, and 6', () => {
  const valid = makeValidSingleLesson();
  assert.deepEqual(auditConversationalLesson(valid), []);

  // Gate 2: broken anchor and missing relatedFile
  const brokenAnchor: ProjectLesson = {
    ...valid,
    conversation: {
      ...valid.conversation,
      relatedFiles: ['src/not-there.ts'],
      assistant: {
        ...valid.conversation.assistant,
        callouts: [{ anchor: { target: 'reference', file: 'src/main.ts', snippet: 'doesNotExist()' }, text: '说明' }],
      },
    },
  };
  const gate2Errors = auditConversationalLesson(brokenAnchor);
  assert.ok(gate2Errors.some(e => e.gate === 2 && e.message.includes('src/not-there.ts')));
  assert.ok(gate2Errors.some(e => e.gate === 2 && e.message.includes('doesNotExist')));

  // Gate 3: single-round with identical starter and reference
  const noDiff: ProjectLesson = { ...valid, reference: valid.starter };
  assert.ok(auditConversationalLesson(noDiff).some(e => e.gate === 3));

  // Gate 5: referencePrompt misses a criterion
  const weakPrompt: ProjectLesson = {
    ...valid,
    conversation: {
      ...valid.conversation,
      referencePrompt: '只检查空输入',
    },
  };
  assert.ok(auditConversationalLesson(weakPrompt).some(e => e.gate === 5));

  // Gate 6: legacy terms (including 工程草稿 and GLOSSARY _Avoid_ words), em dash, chatbot cliché
  const dirtyCopy: ProjectLesson = {
    ...valid,
    conversation: {
      ...valid.conversation,
      intro: {
        ...valid.conversation.intro,
        summary: '好问题！先在我的工程保存工程检查点与工程草稿，对比草稿快照、缺陷代码和中间稿——接下来让我们开始。',
      },
    },
  };
  const gate6Errors = auditConversationalLesson(dirtyCopy);
  assert.ok(gate6Errors.some(e => e.gate === 6 && e.message.includes('我的工程')));
  assert.ok(gate6Errors.some(e => e.gate === 6 && e.message.includes('工程检查点')));
  assert.ok(gate6Errors.some(e => e.gate === 6 && e.message.includes('工程草稿')));
  assert.ok(gate6Errors.some(e => e.gate === 6 && e.message.includes('草稿快照')));
  assert.ok(gate6Errors.some(e => e.gate === 6 && e.message.includes('缺陷代码')));
  assert.ok(gate6Errors.some(e => e.gate === 6 && e.message.includes('中间稿')));
  assert.ok(gate6Errors.some(e => e.gate === 6 && e.message.includes('——')));
  assert.ok(gate6Errors.some(e => e.gate === 6 && e.message.includes('好问题')));
});

test('zero-exemption full catalog audit enforces all 110 lessons, exact topology/scaffold counts, and rejects legacy blocks', () => {
  const distribution = summarizeCatalogDistribution(projectLessons);
  assert.deepEqual(distribution, EXPECTED_CATALOG_DISTRIBUTION);
  const violations = auditConversationalLessons(projectLessons, {
    requireAllMigrated: true,
    enforceFullCatalogDistribution: true,
  });
  assert.deepEqual(violations, []);

  // Reject legacy blocks field and missing conversation in zero-exemption mode
  const withLegacyBlocks = { ...makeValidSingleLesson(), blocks: [{ kind: 'text', text: 'legacy' }] };
  assert.ok(
    auditConversationalLesson(withLegacyBlocks as unknown as ProjectLesson).some(
      v => v.gate === 3 && v.message.includes('blocks'),
    ),
  );
  const missingConversation = auditConversationalLessons([{ id: 'unmigrated' }], {
    requireAllMigrated: true,
  });
  assert.ok(missingConversation.some(v => v.lessonId === 'unmigrated' && v.gate === 3));
});

test('Batch B1 (S1 + E0) has all 11 lessons migrated with exact topologies, bumped versions, and zero audit violations', () => {
  const b1 = getBatchLessons('B1');
  assert.equal(b1.length, 11);
  const modes = { 'single-round': 0, 'two-round': 0, diagnostic: 0 };
  for (const lesson of b1) {
    assert.ok(lesson.conversation, `${lesson.id} should be migrated to LessonConversation`);
    assert.ok(Number(lesson.version) >= 2, `${lesson.id} should bump lesson.version`);
    modes[lesson.conversation.mode]++;
    assert.deepEqual(auditConversationalLesson(lesson), [], lesson.id);
    if (lesson.id === 'structured-answer-challenge') {
      assert.equal(lesson.conversation.promptScaffold, 'challenge');
    } else {
      assert.equal(lesson.conversation.promptScaffold, 'guided');
    }
  }
  assert.deepEqual(modes, { 'single-round': 5, 'two-round': 3, diagnostic: 3 });
});

test('auditConversationalLesson validates suggestedInputs shape, uniqueness, count, and Gate 6 copy hygiene', () => {
  const valid = makeValidSingleLesson();
  const cleanWithSuggestions: ProjectLesson = {
    ...valid,
    suggestedInputs: [
      { label: '换一条查询', input: '另一条输入', note: '核对动态结果' },
      { label: '运行命令', input: { action: 'preview-report', question: '2026-10华东线上销售额' } },
    ],
  };
  assert.deepEqual(auditConversationalLesson(cleanWithSuggestions), []);

  const invalidSuggestions: ProjectLesson = {
    ...valid,
    suggestedInputs: [
      { label: '重复标签', input: valid.input },
      { label: '重复标签', input: '   ' },
      { label: '坏命令', input: {} },
      { label: '超出三条——带破折号', input: '第四条', note: '好问题！' },
    ],
  };
  const errors = auditConversationalLesson(invalidSuggestions);
  assert.ok(errors.some(e => e.gate === 2 && e.message.includes('不应超过 3 条')));
  assert.ok(errors.some(e => e.gate === 2 && e.message.includes('完全重复')));
  assert.ok(errors.some(e => e.gate === 2 && e.message.includes('重复 label')));
  assert.ok(errors.some(e => e.gate === 2 && e.message.includes('不能为空')));
  assert.ok(errors.some(e => e.gate === 2 && e.message.includes('非空普通对象')));
  assert.ok(errors.some(e => e.gate === 6 && e.message.includes('——')));
  assert.ok(errors.some(e => e.gate === 6 && e.message.includes('好问题')));
});
