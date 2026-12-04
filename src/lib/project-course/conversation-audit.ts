import type { ProjectSource } from '../execution/types';
import {
  collectLessonCodeAnchors,
  resolveCodeAnchor,
  type AssistantTurn,
  type IntentCriterion,
  type LessonConversation,
} from './conversation';
import type { ProjectLesson } from './guide';
import { evaluateConversationPrompt, matchCriteria, matchCriterion } from './intent-matcher';

export interface ConversationAuditViolation {
  lessonId: string;
  gate: 2 | 3 | 5 | 6;
  message: string;
}

export const EXPECTED_CATALOG_DISTRIBUTION = {
  total: 110,
  required: 108,
  optional: 2,
  modes: {
    'single-round': 73,
    'two-round': 22,
    diagnostic: 15,
  },
  scaffolds: {
    challenge: 22,
    guided: 88,
  },
} as const;

const UNRELATED_PROBES = [
  '',
  '   ',
  '今天天气不错',
  '帮我查一下明天的日程',
  'hello world',
];

export const FORBIDDEN_LEGACY_TERMS = [
  '工程检查点',
  '代码检查点',
  '工程草稿',
  '个人工程',
  '我的工程',
  '本课示例',
  '草稿保存',
  '草稿快照',
  '缺陷代码',
  '中间稿',
  '补入本课提供的文件',
  '不用参考 main 覆盖',
  '阅读标记由你自己决定',
] as const;

export const FORBIDDEN_CHATBOT_CLICHES = [
  '好问题',
  '太棒了',
  '你完全正确',
  '希望这对你有帮助',
  '接下来让我们',
] as const;

export const FORBIDDEN_DASH_PATTERNS = [
  '——',
  '—',
  ' -- ',
] as const;

function canonicalSourceString(project: ProjectSource): string {
  const files = Object.keys(project.files).sort();
  return JSON.stringify({
    entry: project.entry,
    files: files.map(file => [file, project.files[file]]),
  });
}

function hasFileDiff(before: ProjectSource, after: ProjectSource): boolean {
  const keys = new Set([...Object.keys(before.files), ...Object.keys(after.files)]);
  for (const key of keys) {
    if (before.files[key] !== after.files[key]) return true;
  }
  return false;
}

function auditTurn(
  lessonId: string,
  label: string,
  turn: AssistantTurn,
  violations: ConversationAuditViolation[],
) {
  if (!turn.intentSummary.trim()) {
    violations.push({ lessonId, gate: 2, message: `${label} 缺少 intentSummary` });
  }
  if (turn.callouts.length === 0 || turn.callouts.length > 3) {
    violations.push({
      lessonId,
      gate: 2,
      message: `${label} 的 callouts 数量应为 1～3 条（当前 ${turn.callouts.length} 条）`,
    });
  }
  if (!turn.nextAction.label.trim()) {
    violations.push({ lessonId, gate: 2, message: `${label} 的 nextAction.label 不能为空` });
  }
}

function auditCriteriaSet(
  lessonId: string,
  label: string,
  criteria: readonly IntentCriterion[],
  violations: ConversationAuditViolation[],
) {
  const ids = new Set<string>();
  for (const criterion of criteria) {
    if (!criterion.id.trim() || !criterion.label.trim() || !criterion.hint.trim()) {
      violations.push({ lessonId, gate: 5, message: `${label} 存在空白 id/label/hint` });
    }
    if (ids.has(criterion.id)) {
      violations.push({ lessonId, gate: 5, message: `${label} 存在重复要素 id：${criterion.id}` });
    }
    ids.add(criterion.id);
    if (!criterion.anyOf.length || criterion.anyOf.some(item => !item.trim())) {
      violations.push({ lessonId, gate: 5, message: `${label}/${criterion.id} 的 anyOf 不能为空` });
    }
    for (const probe of UNRELATED_PROBES) {
      if (matchCriterion(probe, criterion)) {
        violations.push({
          lessonId,
          gate: 5,
          message: `${label}/${criterion.id} 误命中无关输入 ${JSON.stringify(probe)}`,
        });
      }
    }
    if (!criterion.allowNegated) {
      for (const pattern of criterion.anyOf) {
        const expanded = pattern.replaceAll('.*', ' ').trim();
        for (const prefix of ['不用', '跳过 ']) {
          const sample = `${prefix}${expanded}`;
          if (matchCriterion(sample, { ...criterion, anyOf: [pattern] })) {
            violations.push({
              lessonId,
              gate: 5,
              message: `${label}/${criterion.id} 否定前缀反例误命中：${JSON.stringify(sample)}（pattern=${JSON.stringify(pattern)}）`,
            });
          }
        }
      }
    }
  }
}

function collectLearnerTexts(lesson: ProjectLesson): { field: string; text: string }[] {
  const items: { field: string; text: string }[] = [
    { field: 'title', text: lesson.title },
    ...(lesson.prerequisites ?? []).map((text, i) => ({ field: `prerequisites[${i}]`, text })),
  ];
  lesson.suggestedInputs?.forEach((suggestion, i) => {
    items.push({ field: `suggestedInputs[${i}].label`, text: suggestion.label });
    if (typeof suggestion.input === 'string') {
      items.push({ field: `suggestedInputs[${i}].input`, text: suggestion.input });
    }
    if (suggestion.note) {
      items.push({ field: `suggestedInputs[${i}].note`, text: suggestion.note });
    }
  });
  const { conversation } = lesson;
  items.push(
    { field: 'intro.summary', text: conversation.intro.summary },
    { field: 'intro.scaffoldNotice.text', text: conversation.intro.scaffoldNotice.text },
    { field: 'intro.observe.prompt', text: conversation.intro.observe.prompt },
    { field: 'intro.observe.expectedPhenomenon', text: conversation.intro.observe.expectedPhenomenon },
  );
  conversation.intro.notes?.forEach((note, i) => {
    items.push({ field: `intro.notes[${i}].title`, text: note.title });
    items.push({ field: `intro.notes[${i}].body`, text: note.body });
  });

  const pushTurn = (prefix: string, turn: AssistantTurn) => {
    items.push({ field: `${prefix}.intentSummary`, text: turn.intentSummary });
    items.push({ field: `${prefix}.nextAction.label`, text: turn.nextAction.label });
    turn.callouts.forEach((callout, i) => {
      items.push({ field: `${prefix}.callouts[${i}].text`, text: callout.text });
      if (callout.simulationNote) {
        items.push({ field: `${prefix}.callouts[${i}].simulationNote`, text: callout.simulationNote });
      }
    });
  };

  const pushCriteria = (prefix: string, criteria: readonly IntentCriterion[]) => {
    criteria.forEach((criterion, i) => {
      items.push({ field: `${prefix}[${i}].label`, text: criterion.label });
      items.push({ field: `${prefix}[${i}].hint`, text: criterion.hint });
    });
  };

  if (conversation.mode === 'single-round') {
    pushCriteria('criteria', conversation.criteria);
    items.push({ field: 'referencePrompt', text: conversation.referencePrompt });
    pushTurn('assistant', conversation.assistant);
  } else if (conversation.mode === 'two-round') {
    pushCriteria('round1.baseCriteria', conversation.round1.baseCriteria);
    items.push({ field: 'round1.partialPrompt', text: conversation.round1.partialPrompt });
    pushTurn('round1.intermediateAssistant', conversation.round1.intermediateAssistant);
    pushCriteria('round2.boundaryCriteria', conversation.round2.boundaryCriteria);
    items.push({ field: 'round2.referencePrompt', text: conversation.round2.referencePrompt });
    items.push({ field: 'round2.fullReferencePrompt', text: conversation.round2.fullReferencePrompt });
    items.push({ field: 'round2.fastForwardNote', text: conversation.round2.fastForwardNote });
    pushTurn('round2.finalAssistant', conversation.round2.finalAssistant);
  } else {
    conversation.rounds.forEach((round, rIndex) => {
      items.push({ field: `rounds[${rIndex}].question`, text: round.question });
      pushCriteria(`rounds[${rIndex}].criteria`, round.criteria);
      items.push({ field: `rounds[${rIndex}].referencePrompt`, text: round.referencePrompt });
      pushTurn(`rounds[${rIndex}].assistant`, round.assistant);
    });
    conversation.localDeliveryChecklist?.forEach((step, i) => {
      items.push({ field: `localDeliveryChecklist[${i}]`, text: step });
    });
  }
  return items;
}

function auditConversationGate2(lesson: ProjectLesson, violations: ConversationAuditViolation[]) {
  const { conversation } = lesson;
  const seenRelated = new Set<string>();
  for (const file of conversation.relatedFiles ?? []) {
    if (!file || seenRelated.has(file)) {
      violations.push({ lessonId: lesson.id, gate: 2, message: `relatedFiles 包含空项或重复项：${file}` });
      continue;
    }
    seenRelated.add(file);
    if (lesson.reference.files[file] === undefined && lesson.starter.files[file] === undefined) {
      violations.push({ lessonId: lesson.id, gate: 2, message: `relatedFiles 文件不存在于 starter 或 reference 快照：${file}` });
    }
  }

  if (lesson.suggestedInputs !== undefined) {
    if (lesson.suggestedInputs.length > 3) {
      violations.push({
        lessonId: lesson.id,
        gate: 2,
        message: `suggestedInputs 数量不应超过 3 条（当前 ${lesson.suggestedInputs.length} 条）`,
      });
    }
    const seenLabels = new Set<string>();
    lesson.suggestedInputs.forEach((item, index) => {
      const label = item.label.trim();
      if (!label) {
        violations.push({ lessonId: lesson.id, gate: 2, message: `suggestedInputs[${index}] 缺少 label` });
      } else if (seenLabels.has(label)) {
        violations.push({ lessonId: lesson.id, gate: 2, message: `suggestedInputs 存在重复 label：${label}` });
      } else {
        seenLabels.add(label);
      }
      if (typeof item.input === 'string') {
        if (!item.input.trim()) {
          violations.push({ lessonId: lesson.id, gate: 2, message: `suggestedInputs[${index}] 的文本 input 不能为空` });
        } else if (lesson.input !== undefined && item.input === lesson.input) {
          violations.push({ lessonId: lesson.id, gate: 2, message: `suggestedInputs[${index}] 与默认 input 完全重复` });
        }
      } else if (!item.input || typeof item.input !== 'object' || Array.isArray(item.input) || Object.keys(item.input).length === 0) {
        violations.push({ lessonId: lesson.id, gate: 2, message: `suggestedInputs[${index}] 的命令对象必须是非空普通对象` });
      }
    });
  }

  const anchors = collectLessonCodeAnchors(conversation);
  if (anchors.length === 0) {
    violations.push({ lessonId: lesson.id, gate: 2, message: '课时至少需要声明 1 个有效 CodeAnchor' });
  }
  for (const anchor of anchors) {
    const resolved = resolveCodeAnchor(lesson, anchor);
    if (!resolved.ok) {
      violations.push({
        lessonId: lesson.id,
        gate: 2,
        message: `锚点解析失败 (${anchor.target}:${anchor.file})：${resolved.reason}`,
      });
    }
  }

  if (conversation.mode === 'single-round') {
    auditTurn(lesson.id, 'assistant', conversation.assistant, violations);
  } else if (conversation.mode === 'two-round') {
    auditTurn(lesson.id, 'round1.intermediateAssistant', conversation.round1.intermediateAssistant, violations);
    auditTurn(lesson.id, 'round2.finalAssistant', conversation.round2.finalAssistant, violations);
  } else {
    conversation.rounds.forEach((round, index) => {
      auditTurn(lesson.id, `rounds[${index}].assistant`, round.assistant, violations);
    });
  }
}

function auditConversationGate3(lesson: ProjectLesson, violations: ConversationAuditViolation[]) {
  const { conversation } = lesson;
  const starterSource = canonicalSourceString(lesson.starter);
  const referenceSource = canonicalSourceString(lesson.reference);

  if (conversation.mode === 'single-round') {
    if (starterSource === referenceSource || !hasFileDiff(lesson.starter, lesson.reference)) {
      violations.push({ lessonId: lesson.id, gate: 3, message: 'single-round 课时的 starter 与 reference 必须存在源码差异' });
    }
  } else if (conversation.mode === 'two-round') {
    const refVersion = lesson.reference.version;
    const initialVersion = conversation.intermediate.version;
    const validInitialVersion =
      initialVersion === `${refVersion}-initial` ||
      (initialVersion.startsWith(`${refVersion}-`) && initialVersion.endsWith('-initial'));
    if (!validInitialVersion) {
      violations.push({
        lessonId: lesson.id,
        gate: 3,
        message: `two-round 初版快照版本号须以 ${refVersion}- 开头并以 -initial 结尾（当前 ${initialVersion}）`,
      });
    }
    const intermediateSource = canonicalSourceString(conversation.intermediate);
    if (
      starterSource === intermediateSource ||
      intermediateSource === referenceSource ||
      starterSource === referenceSource ||
      !hasFileDiff(lesson.starter, conversation.intermediate) ||
      !hasFileDiff(conversation.intermediate, lesson.reference)
    ) {
      violations.push({
        lessonId: lesson.id,
        gate: 3,
        message: 'two-round 课时的 starter、intermediate、reference 三者必须两两不同且 Diff 非空',
      });
    }
  } else {
    if (starterSource !== referenceSource) {
      violations.push({ lessonId: lesson.id, gate: 3, message: 'diagnostic 课时的 starter 与 reference 必须源码完全一致' });
    }
  }
}

function auditConversationGate5(lesson: ProjectLesson, violations: ConversationAuditViolation[]) {
  const { conversation } = lesson;
  if (conversation.mode === 'single-round') {
    auditCriteriaSet(lesson.id, 'criteria', conversation.criteria, violations);
    const result = evaluateConversationPrompt(conversation, { phase: 'unstarted', failedAttempts: 0 }, conversation.referencePrompt);
    if (result.outcome !== 'advance') {
      violations.push({
        lessonId: lesson.id,
        gate: 5,
        message: `referencePrompt 未命中全部要素，缺失：${result.missingIds.join(', ')}`,
      });
    }
  } else if (conversation.mode === 'two-round') {
    auditCriteriaSet(lesson.id, 'round1.baseCriteria', conversation.round1.baseCriteria, violations);
    auditCriteriaSet(lesson.id, 'round2.boundaryCriteria', conversation.round2.boundaryCriteria, violations);

    const partialBase = matchCriteria(conversation.round1.partialPrompt, conversation.round1.baseCriteria);
    const partialBoundary = matchCriteria(conversation.round1.partialPrompt, conversation.round2.boundaryCriteria);
    if (!partialBase.allMatched) {
      violations.push({
        lessonId: lesson.id,
        gate: 5,
        message: `round1.partialPrompt 未命中全部 baseCriteria，缺失：${partialBase.missingIds.join(', ')}`,
      });
    }
    if (partialBoundary.matchedIds.length > 0) {
      violations.push({
        lessonId: lesson.id,
        gate: 5,
        message: `round1.partialPrompt 不应命中 boundaryCriteria，却命中了：${partialBoundary.matchedIds.join(', ')}`,
      });
    }

    const r2Result = evaluateConversationPrompt(conversation, { phase: 'round-1', failedAttempts: 0 }, conversation.round2.referencePrompt);
    if (r2Result.outcome !== 'advance') {
      violations.push({
        lessonId: lesson.id,
        gate: 5,
        message: `round2.referencePrompt 未命中全部 boundaryCriteria，缺失：${r2Result.missingIds.join(', ')}`,
      });
    }

    const fullResult = evaluateConversationPrompt(conversation, { phase: 'unstarted', failedAttempts: 0 }, conversation.round2.fullReferencePrompt);
    if (fullResult.outcome !== 'fast-forward') {
      violations.push({
        lessonId: lesson.id,
        gate: 5,
        message: `round2.fullReferencePrompt 未能在首轮直达终态（outcome=${fullResult.outcome}）`,
      });
    }
  } else {
    conversation.rounds.forEach((round, index) => {
      auditCriteriaSet(lesson.id, `rounds[${index}].criteria`, round.criteria, violations);
      const result = matchCriteria(round.referencePrompt, round.criteria);
      if (!result.allMatched) {
        violations.push({
          lessonId: lesson.id,
          gate: 5,
          message: `rounds[${index}].referencePrompt 未命中全部要素，缺失：${result.missingIds.join(', ')}`,
        });
      }
    });
  }
}

function auditConversationGate6(lesson: ProjectLesson, violations: ConversationAuditViolation[]) {
  const texts = collectLearnerTexts(lesson);
  const allForbidden = [
    ...FORBIDDEN_LEGACY_TERMS,
    ...FORBIDDEN_DASH_PATTERNS,
    ...FORBIDDEN_CHATBOT_CLICHES,
  ];
  for (const { field, text } of texts) {
    for (const token of allForbidden) {
      if (text.includes(token)) {
        violations.push({
          lessonId: lesson.id,
          gate: 6,
          message: `字段 ${field} 含禁用词或连接符 ${JSON.stringify(token)}`,
        });
      }
    }
  }
}

export function auditConversationalLesson(lesson: ProjectLesson): ConversationAuditViolation[] {
  const violations: ConversationAuditViolation[] = [];
  if ('blocks' in lesson && (lesson as { blocks?: unknown }).blocks !== undefined) {
    violations.push({
      lessonId: lesson.id,
      gate: 3,
      message: '存在已废弃的过渡字段 blocks，全量切流后禁止保留旧 GuideBlock 结构',
    });
  }
  auditConversationGate2(lesson, violations);
  auditConversationGate3(lesson, violations);
  auditConversationGate5(lesson, violations);
  auditConversationGate6(lesson, violations);
  return violations;
}

export interface CatalogDistributionSummary {
  total: number;
  required: number;
  optional: number;
  modes: Record<LessonConversation['mode'], number>;
  scaffolds: Record<'challenge' | 'guided', number>;
}

export function summarizeCatalogDistribution(
  lessons: readonly { optional?: boolean; conversation?: LessonConversation }[],
): CatalogDistributionSummary {
  const modes: Record<LessonConversation['mode'], number> = {
    'single-round': 0,
    'two-round': 0,
    diagnostic: 0,
  };
  const scaffolds: Record<'challenge' | 'guided', number> = {
    challenge: 0,
    guided: 0,
  };
  let optional = 0;
  for (const lesson of lessons) {
    if (lesson.optional) optional++;
    if (lesson.conversation) {
      modes[lesson.conversation.mode]++;
      scaffolds[lesson.conversation.promptScaffold]++;
    }
  }
  return {
    total: lessons.length,
    required: lessons.length - optional,
    optional,
    modes,
    scaffolds,
  };
}

export function auditConversationalLessons(
  lessons: readonly { id: string; optional?: boolean; conversation?: LessonConversation; blocks?: unknown }[],
  options: { requireAllMigrated?: boolean; enforceFullCatalogDistribution?: boolean } = {},
): ConversationAuditViolation[] {
  const { requireAllMigrated = false, enforceFullCatalogDistribution = false } = options;
  const violations: ConversationAuditViolation[] = [];
  for (const lesson of lessons) {
    if ('blocks' in lesson && lesson.blocks !== undefined) {
      violations.push({
        lessonId: lesson.id,
        gate: 3,
        message: '存在已废弃的过渡字段 blocks，全量切流后禁止保留旧 GuideBlock 结构',
      });
    }
    if (lesson.conversation !== undefined) {
      violations.push(...auditConversationalLesson(lesson as unknown as ProjectLesson));
    } else if (requireAllMigrated || enforceFullCatalogDistribution) {
      violations.push({
        lessonId: lesson.id,
        gate: 3,
        message: '课时缺少 conversation 契约（零豁免模式下禁止未迁移课时）',
      });
    }
  }

  if (enforceFullCatalogDistribution) {
    const dist = summarizeCatalogDistribution(lessons);
    if (dist.total !== EXPECTED_CATALOG_DISTRIBUTION.total) {
      violations.push({
        lessonId: '__catalog__',
        gate: 3,
        message: `全库已发布课时总数应为 ${EXPECTED_CATALOG_DISTRIBUTION.total}（当前 ${dist.total}）`,
      });
    }
    if (
      dist.required !== EXPECTED_CATALOG_DISTRIBUTION.required ||
      dist.optional !== EXPECTED_CATALOG_DISTRIBUTION.optional
    ) {
      violations.push({
        lessonId: '__catalog__',
        gate: 3,
        message: `全库必修/选修配比应为 ${EXPECTED_CATALOG_DISTRIBUTION.required} + ${EXPECTED_CATALOG_DISTRIBUTION.optional}（当前 ${dist.required} + ${dist.optional}）`,
      });
    }
    for (const mode of ['single-round', 'two-round', 'diagnostic'] as const) {
      if (dist.modes[mode] !== EXPECTED_CATALOG_DISTRIBUTION.modes[mode]) {
        violations.push({
          lessonId: '__catalog__',
          gate: 3,
          message: `拓扑 ${mode} 课时数应为 ${EXPECTED_CATALOG_DISTRIBUTION.modes[mode]}（当前 ${dist.modes[mode]}）`,
        });
      }
    }
    for (const scaffold of ['challenge', 'guided'] as const) {
      if (dist.scaffolds[scaffold] !== EXPECTED_CATALOG_DISTRIBUTION.scaffolds[scaffold]) {
        violations.push({
          lessonId: '__catalog__',
          gate: 3,
          message: `支架 ${scaffold} 课时数应为 ${EXPECTED_CATALOG_DISTRIBUTION.scaffolds[scaffold]}（当前 ${dist.scaffolds[scaffold]}）`,
        });
      }
    }
  }

  return violations;
}
