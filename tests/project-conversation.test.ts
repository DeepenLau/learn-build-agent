import assert from 'node:assert/strict';
import test from 'node:test';
import {
  collectLessonCodeAnchors,
  resolveCodeAnchor,
  resolveCodeAnchorInProject,
  type CodeAnchor,
  type LessonConversation,
} from '../src/lib/project-course/conversation';
import type { ProjectSource } from '../src/lib/execution/types';

const sampleProject: ProjectSource = {
  id: 'business-assistant',
  version: 'sample-v1',
  entry: 'src/main.ts',
  files: {
    'src/main.ts': [
      "import { helper } from './helper';",
      '',
      'export async function run(input: string) {',
      '  if (!input.trim()) throw new Error("empty");',
      '  const value = helper(input);',
      '  return { answer: value };',
      '}',
      '',
    ].join('\n'),
    'src/helper.ts': [
      'export function helper(text: string) {',
      '  const part = text.trim();',
      '  const other = text.trim();',
      '  return part + other;',
      '}',
      '',
    ].join('\n'),
  },
};

test('CodeAnchor resolves exact unique single-line and multi-line snippet ranges with line and column numbers', () => {
  const single = resolveCodeAnchorInProject(sampleProject, {
    target: 'reference',
    file: 'src/main.ts',
    snippet: 'if (!input.trim()) throw new Error("empty");',
  });
  assert.equal(single.ok, true);
  if (single.ok) {
    assert.equal(single.startLine, 4);
    assert.equal(single.endLine, 4);
    assert.equal(single.startColumn, 3);
    assert.equal(single.endColumn, 47);
    assert.equal(single.code, '  if (!input.trim()) throw new Error("empty");');
  }

  const ranged = resolveCodeAnchorInProject(sampleProject, {
    target: 'reference',
    file: 'src/main.ts',
    snippet: 'export async function run(input: string) {',
    endSnippet: 'return { answer: value };',
  });
  assert.equal(ranged.ok, true);
  if (ranged.ok) {
    assert.equal(ranged.startLine, 3);
    assert.equal(ranged.endLine, 6);
    assert.equal(ranged.startColumn, 1);
    assert.equal(ranged.endColumn, 28);
  }
});

test('CodeAnchor rejects missing file, empty snippet, missing snippet, duplicate snippet, and reversed endSnippet', () => {
  assert.equal(
    resolveCodeAnchorInProject(sampleProject, { target: 'reference', file: 'src/missing.ts', snippet: 'run' }).ok,
    false,
  );
  assert.equal(
    resolveCodeAnchorInProject(sampleProject, { target: 'reference', file: 'src/main.ts', snippet: '' }).ok,
    false,
  );
  assert.equal(
    resolveCodeAnchorInProject(sampleProject, { target: 'reference', file: 'src/main.ts', snippet: 'notFound()' }).ok,
    false,
  );
  assert.equal(
    resolveCodeAnchorInProject(sampleProject, { target: 'reference', file: 'src/helper.ts', snippet: 'text.trim()' }).ok,
    false,
  );
  assert.equal(
    resolveCodeAnchorInProject(sampleProject, {
      target: 'reference',
      file: 'src/main.ts',
      snippet: 'return { answer: value };',
      endSnippet: 'export async function run(input: string) {',
    }).ok,
    false,
  );
});

test('resolveCodeAnchor resolves starter, intermediate, and reference snapshots and rejects intermediate on single-round lessons', () => {
  const starter: ProjectSource = { ...sampleProject, version: 'sample-start-v1' };
  const intermediate: ProjectSource = { ...sampleProject, version: 'sample-v1-initial' };
  const anchor: CodeAnchor = { target: 'intermediate', file: 'src/main.ts', snippet: 'const value = helper(input);' };

  const singleConversation: LessonConversation = {
    mode: 'single-round',
    promptScaffold: 'guided',
    intro: {
      summary: '摘要',
      scaffoldNotice: { text: '已提供骨架', anchors: [{ target: 'starter', file: 'src/main.ts', snippet: 'import { helper }' }] },
      observe: { prompt: '观察', expectedPhenomenon: '现象', anchor: { target: 'starter', file: 'src/helper.ts', snippet: 'export function helper' } },
    },
    criteria: [
      { id: 'c1', label: '要素一', hint: '提示一', anyOf: ['空输入'] },
      { id: 'c2', label: '要素二', hint: '提示二', anyOf: ['helper'] },
    ],
    referencePrompt: '空输入并调用 helper',
    assistant: {
      intentSummary: '已落地',
      callouts: [{ anchor: { target: 'reference', file: 'src/main.ts', snippet: 'return { answer: value };' }, text: '说明' }],
      nextAction: { kind: 'run-checks', label: '运行验收套件' },
    },
  };

  assert.equal(
    resolveCodeAnchor({ starter, reference: sampleProject, conversation: singleConversation }, anchor).ok,
    false,
  );
  assert.equal(collectLessonCodeAnchors(singleConversation).length, 3);

  const twoRoundConversation: LessonConversation = {
    mode: 'two-round',
    promptScaffold: 'guided',
    intermediate,
    intro: singleConversation.intro,
    round1: {
      baseCriteria: [{ id: 'base', label: '基础', hint: '基础提示', anyOf: ['helper'] }],
      partialPrompt: '调用 helper',
      intermediateAssistant: {
        intentSummary: '初版已生成',
        callouts: [{ anchor, text: '初版说明' }],
        nextAction: { kind: 'run-sandbox', label: '运行沙箱' },
      },
    },
    round2: {
      boundaryCriteria: [{ id: 'guard', label: '守卫', hint: '守卫提示', anyOf: ['空输入'] }],
      referencePrompt: '补充空输入守卫',
      fullReferencePrompt: '调用 helper 并补充空输入守卫',
      finalAssistant: singleConversation.assistant,
      fastForwardNote: '首轮已补齐守卫。',
    },
  };

  const resolved = resolveCodeAnchor({ starter, reference: sampleProject, conversation: twoRoundConversation }, anchor);
  assert.equal(resolved.ok, true);
  if (resolved.ok) {
    assert.equal(resolved.startLine, 5);
    assert.equal(resolved.endLine, 5);
  }
  assert.equal(collectLessonCodeAnchors(twoRoundConversation).length, 4);
});
