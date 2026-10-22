import type { ProjectSource } from '../execution/types';
import { salesData } from '../course/sales-data';
import { structuredAnswerProject } from './structured';

const main = "import type { Adapters } from './contracts';\nimport { instructions } from './prompt';\nimport { buildRequest } from './budget';\nimport { streamAnswer } from './model';\nimport { parseAnswer } from './answer';\nimport { queryTool, callSchema } from './tool-contract';\nimport { registerSales, dispatch } from './tools';\nimport { parseGroundedAnswer } from './grounded-answer';\n\nexport async function run(input: string, adapters: Adapters) {\n  const request = buildRequest(input, instructions, [queryTool]);\n  registerSales(adapters);\n  const response = await streamAnswer(request, adapters);\n  const calls = response.output.filter(item => item !== null && typeof item === 'object' && 'type' in item && item.type === 'function_call');\n  if (!calls.length) return { answer: parseAnswer(response.output_text) };\n  if (calls.length !== 1) throw new Error('call_limit：本课只执行一次工具调用');\n  const call = callSchema.parse(calls[0]);\n  const receipt = await dispatch(call, adapters);\n  const history = [\n    { role: 'user', content: input }, ...response.output,\n    { type: 'function_call_output', call_id: receipt.callId, output: JSON.stringify(receipt.result) },\n  ];\n  const final = await streamAnswer(buildRequest(history, instructions, [queryTool]), adapters);\n  if (final.output.some(item => item !== null && typeof item === 'object' && 'type' in item && item.type === 'function_call')) throw new Error('call_limit：终答阶段再次请求工具');\n  return parseGroundedAnswer(final.output_text, [receipt]);\n}\n";

const query_sales = "import { z } from 'zod';\nimport { querySchema, regions, type Query, type Fact } from './tool-contract';\n\nconst rowSchema = z.object({\n  id: z.string().min(1), month: querySchema.shape.month, region: z.enum(regions),\n  channel: z.enum(['online', 'offline']), product: z.string().min(1),\n  amountCents: z.number().int().nonnegative().max(Number.MAX_SAFE_INTEGER),\n  quantity: z.number().int().nonnegative(),\n}).strict();\nconst datasetSchema = z.object({ dataset: z.string().min(1), rows: z.array(rowSchema), readError: z.boolean().optional() }).strict();\n\nexport function querySales(input: unknown, query: Query): Fact {\n  const decoded = datasetSchema.safeParse(input);\n  if (!decoded.success || decoded.data.readError) throw new Error('data_unavailable');\n  const { dataset, rows } = decoded.data;\n  if (new Set(rows.map(row => row.id)).size !== rows.length) throw new Error('data_unavailable');\n  const selected = rows.filter(row => row.month === query.month && (!query.region || row.region === query.region));\n  const base = { filters: query, dataset, unit: '分' as const };\n  if (!selected.length) return { ...base, status: 'empty', amountCents: null, rowIds: [] };\n  const amountCents = selected.reduce((total, row) => total + row.amountCents, 0);\n  if (!Number.isSafeInteger(amountCents)) throw new Error('data_unavailable');\n  return { ...base, status: 'found', amountCents, rowIds: selected.map(row => row.id) };\n}\n";

const grounded_answer = "import { z } from 'zod';\nimport { factSchema, type Fact, type Receipt } from './tool-contract';\n\nconst answerSchema = z.object({\n  answer: z.string().trim().min(1), facts: z.array(factSchema),\n  errors: z.array(z.object({ callId: z.string(), code: z.string().min(1) }).strict()),\n}).strict();\nfunction factKey(fact: Fact) {\n  return JSON.stringify([fact.status, fact.amountCents, [...fact.rowIds].sort(), fact.filters.month, fact.filters.region ?? null, fact.dataset, fact.unit]);\n}\nexport function parseGroundedAnswer(text: string, receipts: Receipt[]) {\n  let decoded: unknown;\n  try { decoded = JSON.parse(text); } catch { throw new Error('parse_error：终答不是 JSON'); }\n  const parsed = answerSchema.safeParse(decoded);\n  if (!parsed.success) throw new Error('schema_error：终答字段不符合约定');\n  const expectedFacts = receipts.flatMap(receipt => receipt.result.ok ? [factKey(receipt.result.fact)] : []).sort();\n  const actualFacts = parsed.data.facts.map(factKey).sort();\n  const expectedErrors = receipts.flatMap(receipt => receipt.result.ok ? [] : [JSON.stringify([receipt.callId, receipt.result.code])]).sort();\n  const actualErrors = parsed.data.errors.map(error => JSON.stringify([error.callId, error.code])).sort();\n  if (JSON.stringify(actualFacts) !== JSON.stringify(expectedFacts) || JSON.stringify(actualErrors) !== JSON.stringify(expectedErrors)) {\n    throw new Error('grounding_error：终答的事实或失败回执与工具结果不一致');\n  }\n  return parsed.data;\n}\n";

const tools = "import type { Adapters } from './contracts';\nimport { queryTool, querySchema, factSchema, validateCall, type Receipt } from './tool-contract';\nimport { querySales } from './query-sales';\nimport { salesFixture } from './sales-data';\n\nexport function registerSales(adapters: Adapters) {\n  const data = adapters.hasData ? adapters.data : salesFixture;\n  adapters.registerTool(queryTool.name, args => querySales(data, querySchema.parse(args)));\n}\nexport async function dispatch(value: unknown, adapters: Adapters): Promise<Receipt> {\n  const validated = validateCall(value);\n  const callId = validated.call.call_id;\n  if ('error' in validated) return { callId, result: { ok: false, code: validated.error! } };\n  try {\n    const raw = await adapters.tool(validated.call.name, validated.args, callId);\n    const fact = factSchema.safeParse(raw);\n    return { callId, result: fact.success ? { ok: true, fact: fact.data } : { ok: false, code: 'invalid_result' } };\n  } catch {\n    return { callId, result: { ok: false, code: 'data_unavailable' } };\n  }\n}\n";

const tool_contract = "import { z } from 'zod';\n\nexport const regions = ['华东', '华南', '华北'] as const;\nexport const querySchema = z.object({\n  month: z.string().regex(/^\\d{4}-(0[1-9]|1[0-2])$/),\n  region: z.enum(regions).optional(),\n}).strict();\nexport type Query = z.infer<typeof querySchema>;\nexport const queryTool = {\n  type: 'function', name: 'query_sales',\n  description: '按月份和可选地区查询课程销售记录，金额单位为分。只读，不修改记录。',\n  parameters: { type: 'object', properties: {\n    month: { type: 'string', pattern: '^\\\\d{4}-(0[1-9]|1[0-2])$', description: '月份，例如 2026-10' },\n    region: { type: 'string', enum: [...regions] },\n  }, required: ['month'], additionalProperties: false }, strict: false,\n};\nconst money = z.number().int().nonnegative().max(Number.MAX_SAFE_INTEGER);\nconst provenance = { filters: querySchema, dataset: z.string().min(1), unit: z.literal('分') };\nexport const factSchema = z.discriminatedUnion('status', [\n  z.object({ status: z.literal('found'), amountCents: money, rowIds: z.array(z.string().min(1)).min(1), ...provenance }).strict(),\n  z.object({ status: z.literal('empty'), amountCents: z.null(), rowIds: z.array(z.string()).length(0), ...provenance }).strict(),\n]);\nexport type Fact = z.infer<typeof factSchema>;\nexport const callSchema = z.object({\n  type: z.literal('function_call'), call_id: z.string().regex(/^[A-Za-z0-9_-]{1,100}$/),\n  name: z.string(), arguments: z.string(),\n}).passthrough();\nexport type Call = z.infer<typeof callSchema>;\nexport type ToolResult = { ok: true; fact: Fact } | { ok: false; code: string };\nexport type Receipt = { callId: string; result: ToolResult };\n\nexport function validateCall(value: unknown) {\n  const call = callSchema.parse(value);\n  if (call.name !== queryTool.name) return { call, error: 'unknown_tool' } as const;\n  let decoded: unknown;\n  try { decoded = JSON.parse(call.arguments); }\n  catch { return { call, error: 'invalid_json' } as const; }\n  const args = querySchema.safeParse(decoded);\n  if (!args.success) return { call, error: 'invalid_arguments' } as const;\n  return { call, args: args.data } as const;\n}\n";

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
export const validateToolProject: ProjectSource = { ...salesToolProject, version: 'sales-validation-v1', files: { ...files,
  'src/main.ts': beforeDispatch.replace('  registerSales(adapters);\n', '').replace('queryTool, callSchema', 'queryTool, callSchema, validateCall') + `  return { decision: validateCall(call) };\n}\n`,
} };
export const executeToolProject: ProjectSource = { ...salesToolProject, version: 'sales-execution-v1', files: { ...files,
  'src/main.ts': beforeDispatch + `  return { receipt: await dispatch(call, adapters) };\n}\n`,
} };
export const salesChallengeStarter: ProjectSource = { ...salesToolProject, version: 'sales-challenge-start-v1', files: { ...files,
  'src/query-sales.ts': query_sales.replace('total + row.amountCents', 'total + 0'),
} };
