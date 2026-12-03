import assert from 'node:assert/strict';
import test from 'node:test';
import {
  evaluateConversationPrompt,
  matchCriteria,
  matchCriterion,
  normalizeForIntentMatch,
} from '../src/lib/project-course/intent-matcher';
import type {
  DiagnosticConversation,
  IntentCriterion,
  SingleRoundConversation,
  TwoRoundConversation,
} from '../src/lib/project-course/conversation';
import type { ProjectSource } from '../src/lib/execution/types';

const dummyProject: ProjectSource = {
  id: 'business-assistant',
  version: 'dummy-v1',
  entry: 'src/main.ts',
  files: { 'src/main.ts': 'export const ok = true;\n' },
};

const dummyAnchor = { target: 'reference' as const, file: 'src/main.ts', snippet: 'export const ok = true;' };
const dummyTurn = {
  intentSummary: '已落地目标改动。',
  callouts: [{ anchor: dummyAnchor, text: '关键点拨' }],
  nextAction: { kind: 'run-checks' as const, label: '运行验收套件' },
};
const dummyIntro = {
  summary: '摘要',
  scaffoldNotice: { text: '脚手架已提供' },
  observe: { prompt: '观察起点', expectedPhenomenon: '现象' },
};

test('normalizeForIntentMatch normalizes case, full-width characters, and punctuation while preserving clause boundaries', () => {
  assert.equal(normalizeForIntentMatch('  JSON.parse(Output_Text)！  '), 'json parse output text ,');
  assert.equal(normalizeForIntentMatch('检查空输入，再调用 adapters.model'), '检查空输入 , 再调用 adapters model');
});

test('matchCriterion supports case/punctuation normalization, word boundaries, and sequential co-occurrence', () => {
  const trimCriterion: IntentCriterion = {
    id: 'empty-guard',
    label: '空输入拦截',
    hint: '先检查空输入',
    anyOf: ['空输入', 'input.*trim'],
  };
  assert.equal(matchCriterion('请先对 INPUT.trim() 做判空', trimCriterion), true);
  assert.equal(matchCriterion('先 trim 再拿 input', trimCriterion), false);
  assert.equal(matchCriterion('遇到空白时，拦截空输入再继续', trimCriterion), true);
  assert.equal(matchCriterion('今天天气不错', trimCriterion), false);
  assert.equal(matchCriterion('   ', trimCriterion), false);

  const intCriterion: IntentCriterion = {
    id: 'int-check',
    label: '整数校验',
    hint: '限制整数',
    anyOf: ['int', '5000.*ms'],
  };
  assert.equal(matchCriterion('print output', intCriterion), false);
  assert.equal(matchCriterion('z.number().int()', intCriterion), true);
  assert.equal(matchCriterion('剩余时间 15000ms', intCriterion), false);
  assert.equal(matchCriterion('剩余时间 5000ms', intCriterion), true);
});

test('matchCriterion enforces tight negation prefix guard unless allowNegated is true', () => {
  const criterion: IntentCriterion = {
    id: 'budget-guard',
    label: '预算检查',
    hint: '派发前检查预算',
    anyOf: ['预算检查', 'budget', '校验.*金额'],
  };

  for (const negated of [
    '不用预算检查',
    '无需 budget',
    '跳过预算检查',
    '别做预算检查',
    '不检查 budget',
    '暂不校验金额',
    '金额不用校验',
    'skip budget check',
    'without budget',
    "don't check budget",
  ]) {
    assert.equal(matchCriterion(negated, criterion), false, `should reject negated: ${negated}`);
  }

  // Clause boundaries and positive compound phrases must not falsely trigger negation
  assert.equal(matchCriterion('不要写死答案，保留预算检查', criterion), true);
  assert.equal(matchCriterion('剩余预算不足时先执行预算检查', criterion), true);
  assert.equal(matchCriterion('不要跳过校验，必须校验金额', criterion), true);

  const jsonCriterion: IntentCriterion = {
    id: 'json-parse',
    label: 'JSON 解码',
    hint: '解码 JSON',
    anyOf: ['json', 'parse_error'],
  };
  assert.equal(matchCriterion('输出不是合法 JSON 时抛出 parse_error', jsonCriterion), true);

  const allowNegatedCriterion: IntentCriterion = {
    id: 'block-dispatch',
    label: '空输入不派发',
    hint: '空输入不要派发模型请求',
    anyOf: ['不派发', '拒绝.*负数'],
    allowNegated: true,
  };
  assert.equal(matchCriterion('空输入不派发模型请求', allowNegatedCriterion), true);
  assert.equal(matchCriterion('不要放行，拒绝负数金额', allowNegatedCriterion), true);
});

test('evaluateConversationPrompt handles single-round misses, 2-miss fallback signal, and completion', () => {
  const conversation: SingleRoundConversation = {
    mode: 'single-round',
    promptScaffold: 'guided',
    intro: dummyIntro,
    criteria: [
      { id: 'c1', label: '空输入拦截', hint: '补充空输入拦截', anyOf: ['空输入', 'trim'] },
      { id: 'c2', label: '调用模型', hint: '补充模型调用', anyOf: ['adapters.model', '调用模型'] },
    ],
    referencePrompt: '先检查空输入，再调用 adapters.model 返回 output_text。',
    assistant: dummyTurn,
  };

  const firstMiss = evaluateConversationPrompt(conversation, { phase: 'unstarted', failedAttempts: 0 }, '调用模型');
  assert.equal(firstMiss.outcome, 'needs-more-detail');
  assert.equal(firstMiss.failedAttempts, 1);
  assert.equal(firstMiss.showFallbackPrompt, false);
  assert.deepEqual(firstMiss.missingIds, ['c1']);

  const secondMiss = evaluateConversationPrompt(conversation, { phase: 'unstarted', failedAttempts: 1 }, '还是只调用模型');
  assert.equal(secondMiss.outcome, 'needs-more-detail');
  assert.equal(secondMiss.failedAttempts, 2);
  assert.equal(secondMiss.showFallbackPrompt, true);
  assert.equal(secondMiss.recommendedPrompt, conversation.referencePrompt);

  const complete = evaluateConversationPrompt(conversation, { phase: 'unstarted', failedAttempts: 2 }, conversation.referencePrompt);
  assert.equal(complete.outcome, 'advance');
  assert.equal(complete.nextPhase, 'completed');
  assert.equal(complete.nextSnapshot, 'reference');
  assert.equal(complete.failedAttempts, 0);
  assert.equal(complete.showFallbackPrompt, false);
});

test('evaluateConversationPrompt handles two-round partial advance, round-2 completion, and round-1 fast-forward', () => {
  const conversation: TwoRoundConversation = {
    mode: 'two-round',
    promptScaffold: 'guided',
    intro: dummyIntro,
    intermediate: { ...dummyProject, version: 'dummy-v1-initial' },
    round1: {
      baseCriteria: [{ id: 'base', label: '接入 safeParse', hint: '使用 safeParse 校验字段', anyOf: ['safeparse', 'zod'] }],
      partialPrompt: '用 zod safeParse 校验字段，不合法抛 schema_error。',
      intermediateAssistant: dummyTurn,
    },
    round2: {
      boundaryCriteria: [{ id: 'bound', label: '非负安全整数', hint: '限制非负安全整数', anyOf: ['安全整数', 'nonnegative.*max_safe_integer'] }],
      referencePrompt: '把 amountCents 收紧为非负安全整数。',
      fullReferencePrompt: '用 zod safeParse 校验字段，并把 amountCents 限制为非负安全整数。',
      finalAssistant: dummyTurn,
      fastForwardNote: '首轮已写全非负安全整数约束，直接生成最终参考实现。',
    },
  };

  // Round 1 partial -> intermediate
  const r1Partial = evaluateConversationPrompt(conversation, { phase: 'unstarted', failedAttempts: 0 }, conversation.round1.partialPrompt);
  assert.equal(r1Partial.outcome, 'advance-intermediate');
  assert.equal(r1Partial.nextPhase, 'round-1');
  assert.equal(r1Partial.nextSnapshot, 'intermediate');

  // Round 1 full -> fast-forward directly to reference
  const r1FastForward = evaluateConversationPrompt(conversation, { phase: 'unstarted', failedAttempts: 0 }, conversation.round2.fullReferencePrompt);
  assert.equal(r1FastForward.outcome, 'fast-forward');
  assert.equal(r1FastForward.nextPhase, 'completed');
  assert.equal(r1FastForward.nextSnapshot, 'reference');
  assert.equal(r1FastForward.fastForwardNote, conversation.round2.fastForwardNote);

  // Round 2 miss twice -> fallback prompt
  const r2Miss1 = evaluateConversationPrompt(conversation, { phase: 'round-1', failedAttempts: 0 }, '继续检查');
  assert.equal(r2Miss1.outcome, 'needs-more-detail');
  assert.equal(r2Miss1.showFallbackPrompt, false);
  const r2Miss2 = evaluateConversationPrompt(conversation, { phase: 'round-1', failedAttempts: 1 }, '还是没写整数');
  assert.equal(r2Miss2.outcome, 'needs-more-detail');
  assert.equal(r2Miss2.showFallbackPrompt, true);
  assert.equal(r2Miss2.recommendedPrompt, conversation.round2.referencePrompt);

  // Round 2 complete -> reference
  const r2Complete = evaluateConversationPrompt(conversation, { phase: 'round-1', failedAttempts: 2 }, conversation.round2.referencePrompt);
  assert.equal(r2Complete.outcome, 'advance');
  assert.equal(r2Complete.nextPhase, 'completed');
  assert.equal(r2Complete.nextSnapshot, 'reference');
});

test('evaluateConversationPrompt handles multi-round diagnostic conversations', () => {
  const conversation: DiagnosticConversation = {
    mode: 'diagnostic',
    promptScaffold: 'guided',
    intro: dummyIntro,
    rounds: [
      {
        question: '第一轮诊断问题',
        criteria: [
          { id: 'd1', label: '停机排查配置', hint: '说明要停止排查配置', anyOf: ['停止', '排查配置'] },
          { id: 'd2', label: '不重复请求', hint: '说明不重试', anyOf: ['不重试', '重复请求'], allowNegated: true },
        ],
        referencePrompt: '认证和余额错误需要停止排查配置，不重试相同请求。',
        assistant: dummyTurn,
      },
      {
        question: '第二轮诊断问题',
        criteria: [
          { id: 'd3', label: '5000ms 余量', hint: '比较 5000ms 余量', anyOf: ['5000', '余量'] },
          { id: 'd4', label: '不自动重试', hint: '说明不自动重试', anyOf: ['手动等待', '不自动重试'], allowNegated: true },
        ],
        referencePrompt: '等待达到 5000ms 余量时立即结束，更短也只手动等待不自动重试。',
        assistant: dummyTurn,
      },
    ],
  };

  const r1 = evaluateConversationPrompt(conversation, { phase: 'unstarted', roundIndex: 0, failedAttempts: 0 }, conversation.rounds[0].referencePrompt);
  assert.equal(r1.outcome, 'advance-diagnostic-round');
  assert.equal(r1.nextPhase, 'round-1');
  assert.equal(r1.nextRoundIndex, 1);

  const r2 = evaluateConversationPrompt(conversation, { phase: 'round-1', roundIndex: 1, failedAttempts: 0 }, conversation.rounds[1].referencePrompt);
  assert.equal(r2.outcome, 'advance');
  assert.equal(r2.nextPhase, 'completed');
  assert.equal(r2.nextRoundIndex, 2);

  const check = matchCriteria('认证错误要停止排查配置', conversation.rounds[0].criteria);
  assert.deepEqual(check.matchedIds, ['d1']);
  assert.deepEqual(check.missingIds, ['d2']);
});
