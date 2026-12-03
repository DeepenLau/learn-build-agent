import type { ProjectSource } from '../execution/types';
import { streamingRecoveryProject } from './streaming';

const budget = `import type { ModelRequest } from './contracts';

const policy = {
  contextWindow: 2048,
  maxOutputTokens: 512,
  remainingOutputTokens: 512,
  safetyMargin: 128,
};

function estimateTokens(text: string) {
  let bytes = 0;
  for (const character of text) {
    const point = character.codePointAt(0)!;
    bytes += point <= 0x7f ? 1 : point <= 0x7ff ? 2 : point <= 0xffff ? 3 : 4;
  }
  return bytes;
}

export function buildRequest(input: string, instructions: string): ModelRequest {
  if (typeof input !== 'string' || !input.trim()) throw new Error('input_error：请输入问题');
  if (Object.values(policy).some(value => !Number.isSafeInteger(value) || value < 0) || policy.maxOutputTokens === 0) {
    throw new Error('budget_error：预算必须是有效整数');
  }
  if (policy.remainingOutputTokens < policy.maxOutputTokens) throw new Error('budget_error：剩余输出预算不足');
  const estimatedInput = estimateTokens(JSON.stringify({ input, instructions }));
  if (estimatedInput + policy.maxOutputTokens + policy.safetyMargin >= policy.contextWindow) {
    throw new Error('budget_error：输入、输出和安全余量已占满上下文窗口');
  }
  return { input, instructions, max_output_tokens: policy.maxOutputTokens };
}
`;

export const requestBudgetStarter: ProjectSource = {
  ...streamingRecoveryProject, version: 'budget-start-v1',
  files: { ...streamingRecoveryProject.files, 'src/budget.ts': budget.slice(0, budget.indexOf('export function buildRequest')) + `export function buildRequest(input: string, instructions: string): ModelRequest {\n  return { input, instructions, max_output_tokens: policy.maxOutputTokens };\n}\n` },
};
export const requestBudgetProject: ProjectSource = {
  ...requestBudgetStarter, version: 'budget-v1',
  files: { ...requestBudgetStarter.files, 'src/budget.ts': budget, 'src/main.ts': `import type { Adapters } from './contracts';
import { instructions } from './prompt';
import { buildRequest } from './budget';
import { streamAnswer } from './model';

export async function run(input: string, adapters: Adapters) {
  const request = buildRequest(input, instructions);
  const response = await streamAnswer(request, adapters);
  return { answer: response.output_text };
}
` },
};

const structuredPrompt = `export const instructions = '返回销售摘要 JSON。只输出一个对象：region 为非空字符串，amountCents 为非负安全整数（单位分），source 为非空字符串。只使用给定事实。';\n`;
const structuredMain = `import type { Adapters } from './contracts';
import { instructions } from './prompt';
import { buildRequest } from './budget';
import { streamAnswer } from './model';
import { parseAnswer } from './answer';

export async function run(input: string, adapters: Adapters) {
  const request = buildRequest(input, instructions);
  const response = await streamAnswer(request, adapters);
  return { answer: parseAnswer(response.output_text) };
}
`;

export const parseAnswerStarter: ProjectSource = {
  ...requestBudgetProject, version: 'parse-start-v1',
  files: { ...requestBudgetProject.files, 'src/prompt.ts': structuredPrompt, 'src/main.ts': structuredMain,
    'src/answer.ts': `export function parseAnswer(text: string): unknown { return text; }\n`,
  },
};
export const parsedAnswerProject: ProjectSource = {
  ...parseAnswerStarter, version: 'parse-v1',
  files: { ...parseAnswerStarter.files, 'src/answer.ts': `export function parseAnswer(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    throw new Error('parse_error：模型输出不是合法 JSON，请查看模型返回');
  }
}
` },
};

export const validateAnswerStarter: ProjectSource = {
  ...parsedAnswerProject, version: 'validate-start-v1',
};
export const structuredAnswerProject: ProjectSource = {
  ...validateAnswerStarter, version: 'structured-v1',
  files: { ...validateAnswerStarter.files, 'src/answer.ts': `import { z } from 'zod';

const summary = z.object({
  region: z.string().trim().min(1),
  amountCents: z.number().int().nonnegative().max(Number.MAX_SAFE_INTEGER),
  source: z.string().trim().min(1),
}).strict();

export function parseAnswer(text: string) {
  let decoded: unknown;
  try {
    decoded = JSON.parse(text);
  } catch {
    throw new Error('parse_error：模型输出不是合法 JSON，请查看模型返回');
  }
  const result = summary.safeParse(decoded);
  if (!result.success) {
    const fields = result.error.issues.map(issue => issue.path.join('.') || '响应对象').join('、');
    throw new Error('schema_error：字段不符合约定：' + fields);
  }
  return result.data;
}
` },
};
export const validateAnswerInitialProject: ProjectSource = {
  ...structuredAnswerProject, version: 'structured-v1-initial',
  files: { ...structuredAnswerProject.files, 'src/answer.ts': structuredAnswerProject.files['src/answer.ts'].replace('z.number().int().nonnegative().max(Number.MAX_SAFE_INTEGER)', 'z.number()') },
};
export const structuredChallengeStarter: ProjectSource = {
  ...structuredAnswerProject, version: 'structured-challenge-start-v1',
  files: { ...structuredAnswerProject.files, 'src/answer.ts': structuredAnswerProject.files['src/answer.ts'].replace('z.number().int().nonnegative().max(Number.MAX_SAFE_INTEGER)', 'z.number()') },
};
export const structuredChallengeInitialProject: ProjectSource = {
  ...structuredAnswerProject, version: 'structured-v1-challenge-initial',
  files: { ...structuredAnswerProject.files, 'src/answer.ts': structuredAnswerProject.files['src/answer.ts'].replace('z.number().int().nonnegative().max(Number.MAX_SAFE_INTEGER)', 'z.number().int().nonnegative()') },
};
