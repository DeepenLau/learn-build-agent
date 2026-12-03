import type {
  AssistantTurn,
  IntentCriterion,
  LessonConversation,
  SnapshotTarget,
} from './conversation';

const CLAUSE_BOUNDARY_RE = /[。！？,;!?,\n]+|\.(?=\s|$)/g;
const CONTRACTION_APOSTROPHE_RE = /(?<=[a-z])'(?=[a-z])/g;
const NON_TOKEN_RE = /[^\p{L}\p{N},]+/gu;
const MULTI_COMMA_RE = /(?:\s*,\s*)+/g;

const ZH_NEGATION_PREFIX_RE =
  /(?:不用|无需|无须|不必|不要|跳过|忽略|暂不|先不|省去|去掉|免去|别|不)(?:\s*(?:再|先|去|做|加|写|用|开|启|进行|检查|校验|验证|判断|拦截|限制|区分|保留|处理|调用|启用|开启|执行|添加|设置|接入|传入|返回)){0,2}$/;

const EN_NEGATION_PREFIX_RE =
  /(?:^|\s)(?:dont|do\s+not|without|skip|never|ignore|omit|avoid|no)(?:\s+(?:check|validate|add|use|handle|guard|enforce|run|do|include|require))?$/;

export function normalizeForIntentMatch(text: string): string {
  return text
    .normalize('NFKC')
    .toLocaleLowerCase()
    .replace(CONTRACTION_APOSTROPHE_RE, '')
    .replace(CLAUSE_BOUNDARY_RE, ' , ')
    .replace(NON_TOKEN_RE, ' ')
    .replace(MULTI_COMMA_RE, ' , ')
    .trim();
}

function normalizePatternPart(part: string): string {
  return normalizeForIntentMatch(part).replaceAll(',', ' ').replace(/\s+/g, ' ').trim();
}

function isAsciiLetter(char: string | undefined): boolean {
  return char !== undefined && char >= 'a' && char <= 'z';
}

function isAsciiDigit(char: string | undefined): boolean {
  return char !== undefined && char >= '0' && char <= '9';
}

function hasValidBoundaries(text: string, start: number, end: number): boolean {
  const first = text[start];
  const last = text[end - 1];
  const prev = start > 0 ? text[start - 1] : undefined;
  const next = end < text.length ? text[end] : undefined;

  if (isAsciiLetter(first) && isAsciiLetter(prev)) return false;
  if (isAsciiDigit(first) && isAsciiDigit(prev)) return false;
  if (isAsciiLetter(last) && isAsciiLetter(next)) return false;
  if (isAsciiDigit(last) && isAsciiDigit(next)) return false;
  return true;
}

function isNegatedAt(normalizedText: string, index: number): boolean {
  const lastComma = normalizedText.lastIndexOf(',', index - 1);
  const clausePrefix = normalizedText.slice(lastComma + 1, index).trimEnd();
  if (!clausePrefix) return false;
  return ZH_NEGATION_PREFIX_RE.test(clausePrefix) || EN_NEGATION_PREFIX_RE.test(clausePrefix);
}

function findNextValidToken(
  normalizedText: string,
  token: string,
  fromIndex: number,
  allowNegated: boolean,
): number {
  let cursor = fromIndex;
  while (cursor <= normalizedText.length - token.length) {
    const found = normalizedText.indexOf(token, cursor);
    if (found < 0) return -1;
    const end = found + token.length;
    if (hasValidBoundaries(normalizedText, found, end)) {
      if (allowNegated || !isNegatedAt(normalizedText, found)) {
        return found;
      }
    }
    cursor = found + 1;
  }
  return -1;
}

function matchPattern(normalizedText: string, pattern: string, allowNegated: boolean): boolean {
  const parts = pattern
    .split('.*')
    .map(normalizePatternPart)
    .filter(Boolean);
  if (parts.length === 0) return false;

  let cursor = 0;
  for (const part of parts) {
    const found = findNextValidToken(normalizedText, part, cursor, allowNegated);
    if (found < 0) return false;
    cursor = found + part.length;
  }
  return true;
}

export function matchCriterion(input: string, criterion: IntentCriterion): boolean {
  const normalized = normalizeForIntentMatch(input);
  if (!normalized || normalized === ',') return false;
  const allowNegated = Boolean(criterion.allowNegated);
  return criterion.anyOf.some(pattern => matchPattern(normalized, pattern, allowNegated));
}

export interface CriteriaMatchResult {
  matched: IntentCriterion[];
  missing: IntentCriterion[];
  matchedIds: string[];
  missingIds: string[];
  allMatched: boolean;
}

export function matchCriteria(input: string, criteria: readonly IntentCriterion[]): CriteriaMatchResult {
  const matched: IntentCriterion[] = [];
  const missing: IntentCriterion[] = [];
  for (const criterion of criteria) {
    if (matchCriterion(input, criterion)) matched.push(criterion);
    else missing.push(criterion);
  }
  return {
    matched,
    missing,
    matchedIds: matched.map(item => item.id),
    missingIds: missing.map(item => item.id),
    allMatched: missing.length === 0,
  };
}

export type ConversationPhase = 'unstarted' | 'round-1' | 'completed';

export interface ConversationEvaluationState {
  phase: ConversationPhase;
  roundIndex?: number;
  failedAttempts: number;
}

export type PromptEvaluationResult =
  | {
      outcome: 'advance';
      nextPhase: 'completed';
      nextSnapshot: 'reference';
      nextRoundIndex?: number;
      assistant: AssistantTurn;
      matchedIds: string[];
      missingIds: [];
      failedAttempts: 0;
      showFallbackPrompt: false;
    }
  | {
      outcome: 'advance-intermediate';
      nextPhase: 'round-1';
      nextSnapshot: 'intermediate';
      assistant: AssistantTurn;
      matchedIds: string[];
      missingIds: string[];
      failedAttempts: 0;
      showFallbackPrompt: false;
    }
  | {
      outcome: 'fast-forward';
      nextPhase: 'completed';
      nextSnapshot: 'reference';
      assistant: AssistantTurn;
      fastForwardNote: string;
      matchedIds: string[];
      missingIds: [];
      failedAttempts: 0;
      showFallbackPrompt: false;
    }
  | {
      outcome: 'advance-diagnostic-round';
      nextPhase: 'round-1';
      nextSnapshot: 'reference';
      nextRoundIndex: number;
      assistant: AssistantTurn;
      matchedIds: string[];
      missingIds: [];
      failedAttempts: 0;
      showFallbackPrompt: false;
    }
  | {
      outcome: 'needs-more-detail';
      nextPhase: ConversationPhase;
      nextSnapshot: SnapshotTarget;
      nextRoundIndex?: number;
      matchedIds: string[];
      missingIds: string[];
      missingCriteria: IntentCriterion[];
      failedAttempts: number;
      showFallbackPrompt: boolean;
      recommendedPrompt: string;
    };

export function activeCriteriaForState(
  conversation: LessonConversation,
  state: Pick<ConversationEvaluationState, 'phase' | 'roundIndex'>,
): IntentCriterion[] {
  if (conversation.mode === 'single-round') {
    return [...conversation.criteria];
  }
  if (conversation.mode === 'two-round') {
    if (state.phase === 'round-1') return [...conversation.round2.boundaryCriteria];
    return [...conversation.round1.baseCriteria, ...conversation.round2.boundaryCriteria];
  }
  const index = Math.min(
    state.roundIndex ?? (state.phase === 'round-1' ? 1 : 0),
    conversation.rounds.length - 1,
  );
  return [...conversation.rounds[index].criteria];
}

export function evaluateConversationPrompt(
  conversation: LessonConversation,
  state: ConversationEvaluationState,
  input: string,
): PromptEvaluationResult {
  if (conversation.mode === 'single-round') {
    const result = matchCriteria(input, conversation.criteria);
    if (result.allMatched) {
      return {
        outcome: 'advance',
        nextPhase: 'completed',
        nextSnapshot: 'reference',
        assistant: conversation.assistant,
        matchedIds: result.matchedIds,
        missingIds: [],
        failedAttempts: 0,
        showFallbackPrompt: false,
      };
    }
    const nextFailed = state.failedAttempts + 1;
    return {
      outcome: 'needs-more-detail',
      nextPhase: 'unstarted',
      nextSnapshot: 'starter',
      matchedIds: result.matchedIds,
      missingIds: result.missingIds,
      missingCriteria: result.missing,
      failedAttempts: nextFailed,
      showFallbackPrompt: nextFailed >= 2,
      recommendedPrompt: conversation.referencePrompt,
    };
  }

  if (conversation.mode === 'two-round') {
    if (state.phase === 'unstarted') {
      const base = matchCriteria(input, conversation.round1.baseCriteria);
      const boundary = matchCriteria(input, conversation.round2.boundaryCriteria);
      if (base.allMatched && boundary.allMatched) {
        return {
          outcome: 'fast-forward',
          nextPhase: 'completed',
          nextSnapshot: 'reference',
          assistant: conversation.round2.finalAssistant,
          fastForwardNote: conversation.round2.fastForwardNote,
          matchedIds: [...base.matchedIds, ...boundary.matchedIds],
          missingIds: [],
          failedAttempts: 0,
          showFallbackPrompt: false,
        };
      }
      if (base.allMatched) {
        return {
          outcome: 'advance-intermediate',
          nextPhase: 'round-1',
          nextSnapshot: 'intermediate',
          assistant: conversation.round1.intermediateAssistant,
          matchedIds: [...base.matchedIds, ...boundary.matchedIds],
          missingIds: boundary.missingIds,
          failedAttempts: 0,
          showFallbackPrompt: false,
        };
      }
      const nextFailed = state.failedAttempts + 1;
      return {
        outcome: 'needs-more-detail',
        nextPhase: 'unstarted',
        nextSnapshot: 'starter',
        matchedIds: [...base.matchedIds, ...boundary.matchedIds],
        missingIds: base.missingIds,
        missingCriteria: base.missing,
        failedAttempts: nextFailed,
        showFallbackPrompt: nextFailed >= 2,
        recommendedPrompt: conversation.round1.partialPrompt,
      };
    }

    const boundary = matchCriteria(input, conversation.round2.boundaryCriteria);
    if (boundary.allMatched) {
      return {
        outcome: 'advance',
        nextPhase: 'completed',
        nextSnapshot: 'reference',
        assistant: conversation.round2.finalAssistant,
        matchedIds: boundary.matchedIds,
        missingIds: [],
        failedAttempts: 0,
        showFallbackPrompt: false,
      };
    }
    const nextFailed = state.failedAttempts + 1;
    return {
      outcome: 'needs-more-detail',
      nextPhase: 'round-1',
      nextSnapshot: 'intermediate',
      matchedIds: boundary.matchedIds,
      missingIds: boundary.missingIds,
      missingCriteria: boundary.missing,
      failedAttempts: nextFailed,
      showFallbackPrompt: nextFailed >= 2,
      recommendedPrompt: conversation.round2.referencePrompt,
    };
  }

  const index = Math.min(
    state.roundIndex ?? (state.phase === 'round-1' ? 1 : 0),
    conversation.rounds.length - 1,
  );
  const round = conversation.rounds[index];
  const result = matchCriteria(input, round.criteria);
  if (result.allMatched) {
    if (index + 1 < conversation.rounds.length) {
      return {
        outcome: 'advance-diagnostic-round',
        nextPhase: 'round-1',
        nextSnapshot: 'reference',
        nextRoundIndex: index + 1,
        assistant: round.assistant,
        matchedIds: result.matchedIds,
        missingIds: [],
        failedAttempts: 0,
        showFallbackPrompt: false,
      };
    }
    return {
      outcome: 'advance',
      nextPhase: 'completed',
      nextSnapshot: 'reference',
      nextRoundIndex: conversation.rounds.length,
      assistant: round.assistant,
      matchedIds: result.matchedIds,
      missingIds: [],
      failedAttempts: 0,
      showFallbackPrompt: false,
    };
  }

  const nextFailed = state.failedAttempts + 1;
  return {
    outcome: 'needs-more-detail',
    nextPhase: state.phase,
    nextSnapshot: index > 0 ? 'reference' : 'starter',
    nextRoundIndex: index,
    matchedIds: result.matchedIds,
    missingIds: result.missingIds,
    missingCriteria: result.missing,
    failedAttempts: nextFailed,
    showFallbackPrompt: nextFailed >= 2,
    recommendedPrompt: round.referencePrompt,
  };
}
