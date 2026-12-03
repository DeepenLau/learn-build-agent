import type { ProjectSource } from '../execution/types';
import { salesData } from '../course/sales-data';
import { structuredAnswerProject } from './structured';

const main = String.raw`import type { Adapters } from './contracts';
import { instructions } from './prompt';
import { buildRequest } from './budget';
import { streamAnswer } from './model';
import { parseAnswer } from './answer';
import { queryTool, callSchema } from './tool-contract';
import { registerSales, dispatch } from './tools';
import { parseGroundedAnswer } from './grounded-answer';

export async function run(input: string, adapters: Adapters) {
  const request = buildRequest(input, instructions, [queryTool]);
  registerSales(adapters);
  const response = await streamAnswer(request, adapters);
  const calls = response.output.filter(item => item !== null && typeof item === 'object' && 'type' in item && item.type === 'function_call');
  if (!calls.length) {
    try { parseAnswer(input); } catch { throw new Error('missing_tool：销售问题未得到查询请求'); }
    return { answer: parseAnswer(response.output_text) };
  }
  if (calls.length !== 1) throw new Error('call_limit：本课只执行一次工具调用');
  const call = callSchema.parse(calls[0]);
  const receipt = await dispatch(call, adapters);
  const history = [
    { role: 'user', content: input }, ...response.output,
    { type: 'function_call_output', call_id: receipt.callId, output: JSON.stringify(receipt.result) },
  ];
  const final = await streamAnswer(buildRequest(history, instructions, [queryTool]), adapters);
  if (final.output.some(item => item !== null && typeof item === 'object' && 'type' in item && item.type === 'function_call')) throw new Error('call_limit：终答阶段再次请求工具');
  return parseGroundedAnswer(final.output_text, [receipt]);
}
`;

const query_sales = String.raw`import { z } from 'zod';
import { querySchema, regions, type Query, type Fact } from './tool-contract';

const rowSchema = z.object({
  id: z.string().min(1), month: querySchema.shape.month, region: z.enum(regions),
  channel: z.enum(['online', 'offline']), product: z.string().min(1),
  amountCents: z.number().int().nonnegative().max(Number.MAX_SAFE_INTEGER),
  quantity: z.number().int().nonnegative(),
}).strict();
const datasetSchema = z.object({ dataset: z.string().min(1), rows: z.array(rowSchema), readError: z.boolean().optional() }).strict();

export function querySales(input: unknown, query: Query): Fact {
  const decoded = datasetSchema.safeParse(input);
  if (!decoded.success || decoded.data.readError) throw new Error('data_unavailable');
  const { dataset, rows } = decoded.data;
  if (new Set(rows.map(row => row.id)).size !== rows.length) throw new Error('data_unavailable');
  const selected = rows.filter(row => row.month === query.month && (!query.region || row.region === query.region));
  const base = { filters: query, dataset, unit: '分' as const };
  if (!selected.length) return { ...base, status: 'empty', amountCents: null, rowIds: [] };
  const amountCents = selected.reduce((total, row) => total + row.amountCents, 0);
  if (!Number.isSafeInteger(amountCents)) throw new Error('data_unavailable');
  return { ...base, status: 'found', amountCents, rowIds: selected.map(row => row.id) };
}
`;

const grounded_answer = String.raw`import { z } from 'zod';
import { factSchema, type Fact, type Receipt } from './tool-contract';

const answerSchema = z.object({
  answer: z.string().trim().min(1), facts: z.array(factSchema),
  errors: z.array(z.object({ callId: z.string(), code: z.string().min(1) }).strict()),
}).strict();
function factKey(fact: Fact) {
  return JSON.stringify([fact.status, fact.amountCents, [...fact.rowIds].sort(), fact.filters.month, fact.filters.region ?? null, fact.dataset, fact.unit]);
}
export function parseGroundedAnswer(text: string, receipts: Receipt[]) {
  let decoded: unknown;
  try { decoded = JSON.parse(text); } catch { throw new Error('parse_error：终答不是 JSON'); }
  const parsed = answerSchema.safeParse(decoded);
  if (!parsed.success) throw new Error('schema_error：终答字段不符合约定');
  const expectedFacts = receipts.flatMap(receipt => receipt.result.ok ? [factKey(receipt.result.fact)] : []).sort();
  const actualFacts = parsed.data.facts.map(factKey).sort();
  const expectedErrors = receipts.flatMap(receipt => receipt.result.ok ? [] : [JSON.stringify([receipt.callId, receipt.result.code])]).sort();
  const actualErrors = parsed.data.errors.map(error => JSON.stringify([error.callId, error.code])).sort();
  if (JSON.stringify(actualFacts) !== JSON.stringify(expectedFacts) || JSON.stringify(actualErrors) !== JSON.stringify(expectedErrors)) {
    throw new Error('grounding_error：终答的事实或失败回执与工具结果不一致');
  }
  return parsed.data;
}
`;

const tools = String.raw`import type { Adapters } from './contracts';
import { queryTool, querySchema, factSchema, validateCall, type Receipt } from './tool-contract';
import { querySales } from './query-sales';
import { salesFixture } from './sales-data';

export function registerSales(adapters: Adapters) {
  const data = adapters.hasData ? adapters.data : salesFixture;
  adapters.registerTool(queryTool.name, args => querySales(data, querySchema.parse(args)));
}
export async function dispatch(value: unknown, adapters: Adapters): Promise<Receipt> {
  const validated = validateCall(value);
  const callId = validated.call.call_id;
  if ('error' in validated) return { callId, result: { ok: false, code: validated.error! } };
  try {
    const raw = await adapters.tool(validated.call.name, validated.args, callId);
    const fact = factSchema.safeParse(raw);
    return { callId, result: fact.success ? { ok: true, fact: fact.data } : { ok: false, code: 'invalid_result' } };
  } catch {
    return { callId, result: { ok: false, code: 'data_unavailable' } };
  }
}
`;

const tool_contract = String.raw`import { z } from 'zod';

export const regions = ['华东', '华南', '华北'] as const;
export const querySchema = z.object({
  month: z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/),
  region: z.enum(regions).optional(),
}).strict();
export type Query = z.infer<typeof querySchema>;
export const queryTool = {
  type: 'function', name: 'query_sales',
  description: '按月份和可选地区查询课程销售记录，金额单位为分。只读，不修改记录。',
  parameters: { type: 'object', properties: {
    month: { type: 'string', pattern: '^\\d{4}-(0[1-9]|1[0-2])$', description: '月份，例如 2026-10' },
    region: { type: 'string', enum: [...regions] },
  }, required: ['month'], additionalProperties: false }, strict: false,
};
const money = z.number().int().nonnegative().max(Number.MAX_SAFE_INTEGER);
const provenance = { filters: querySchema, dataset: z.string().min(1), unit: z.literal('分') };
export const factSchema = z.discriminatedUnion('status', [
  z.object({ status: z.literal('found'), amountCents: money, rowIds: z.array(z.string().min(1)).min(1), ...provenance }).strict(),
  z.object({ status: z.literal('empty'), amountCents: z.null(), rowIds: z.array(z.string()).length(0), ...provenance }).strict(),
]);
export type Fact = z.infer<typeof factSchema>;
export const callSchema = z.object({
  type: z.literal('function_call'), call_id: z.string().regex(/^[A-Za-z0-9_-]{1,100}$/),
  name: z.string(), arguments: z.string(),
}).passthrough();
export type Call = z.infer<typeof callSchema>;
export type ToolResult = { ok: true; fact: Fact } | { ok: false; code: string };
export type Receipt = { callId: string; result: ToolResult };

export function validateCall(value: unknown) {
  const call = callSchema.parse(value);
  if (call.name !== queryTool.name) return { call, error: 'unknown_tool' } as const;
  let decoded: unknown;
  try { decoded = JSON.parse(call.arguments); }
  catch { return { call, error: 'invalid_json' } as const; }
  const args = querySchema.safeParse(decoded);
  if (!args.success) return { call, error: 'invalid_arguments' } as const;
  return { call, args: args.data } as const;
}
`;

const contracts = structuredAnswerProject.files['src/contracts.ts']
  .replace('input: string;', 'input: string | unknown[];\n  tools?: unknown[];')
  .replace('export interface Adapters {', `export interface Adapters {
  hasData: boolean;
  data: unknown;
  registerTool<T>(name: string, handler: (args: T) => unknown): void;
  tool(name: string, args: unknown, callId: string): Promise<unknown>;`);
const budget = structuredAnswerProject.files['src/budget.ts']
  .replace('contextWindow: 2048', 'contextWindow: 16384')
  .replace('maxOutputTokens: 512', 'maxOutputTokens: 2048')
  .replace('remainingOutputTokens: 512', 'remainingOutputTokens: 2048')
  .replace('input: string, instructions: string', 'input: string | unknown[], instructions: string, tools: unknown[] = []')
  .replace("typeof input !== 'string' || !input.trim()", "typeof input === 'string' ? !input.trim() : !Array.isArray(input) || !input.length")
  .replace('JSON.stringify({ input, instructions })', 'JSON.stringify({ input, instructions, tools })')
  .replace('return { input, instructions, max_output_tokens:', 'return { input, instructions, tools, max_output_tokens:');
const files = {
  ...structuredAnswerProject.files,
  'src/contracts.ts': contracts,
  'src/budget.ts': budget,
  'src/prompt.ts': `export const instructions = '你是业务助理。销售问题必须先调用 query_sales，保留工具筛选条件、单位和来源。收到工具回执后只输出 JSON：{answer:非空文本,facts:原样事实数组,errors:[{callId,code}]}；空结果说明未找到记录，失败说明无法查询，不编造金额。直接提供销售摘要 JSON 时沿用 region/amountCents/source 格式。';\n`,
  'src/sales-data.ts': 'export const salesFixture = ' + JSON.stringify({ dataset: 'course-sales-v1', rows: salesData }, null, 2) + ';\n',
  'src/tool-contract.ts': tool_contract,
  'src/query-sales.ts': query_sales,
  'src/tools.ts': tools,
  'src/grounded-answer.ts': grounded_answer,
  'src/main.ts': main,
};
export const salesToolProject: ProjectSource = { ...structuredAnswerProject, version: 'sales-feedback-v1', files };

const beforeDispatch = main.slice(0, main.indexOf('  const receipt ='));
export const describeToolProject: ProjectSource = { ...salesToolProject, version: 'sales-description-v1', files: { ...files,
  'src/main.ts': beforeDispatch.slice(0, beforeDispatch.indexOf('  const call =')).replace('  registerSales(adapters);\n', '') + `  return { decision: calls[0] };\n}\n`,
} };
export const validateToolInitialProject: ProjectSource = { ...salesToolProject, version: 'sales-validation-v1-initial', files: { ...files,
  'src/main.ts': beforeDispatch.replace('  registerSales(adapters);\n', '') + `  return { decision: { call, args: JSON.parse(call.arguments) } };\n}\n`,
} };
export const validateToolProject: ProjectSource = { ...salesToolProject, version: 'sales-validation-v1', files: { ...files,
  'src/main.ts': beforeDispatch.replace('  registerSales(adapters);\n', '').replace('queryTool, callSchema', 'queryTool, callSchema, validateCall') + `  return { decision: validateCall(call) };\n}\n`,
} };
export const executeToolProject: ProjectSource = { ...salesToolProject, version: 'sales-execution-v1', files: { ...files,
  'src/main.ts': beforeDispatch + `  return { receipt: await dispatch(call, adapters) };\n}\n`,
} };
export const salesChallengeStarter: ProjectSource = { ...salesToolProject, version: 'sales-challenge-start-v1', files: { ...files,
  'src/query-sales.ts': query_sales.replace('total + row.amountCents', 'total + 0'),
} };

export const describeToolStarter: ProjectSource = { ...salesToolProject, version: 'sales-description-start-v1', files: { ...files,
  'src/main.ts': structuredAnswerProject.files['src/main.ts'],
  'src/prompt.ts': structuredAnswerProject.files['src/prompt.ts'],
} };
