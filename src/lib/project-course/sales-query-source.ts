export const salesQueryContractSource = String.raw`import { z } from 'zod';

export const regions = ['华东', '华南', '华北'] as const;
export const channels = ['online', 'offline'] as const;
export const querySchema = z.object({
  month: z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/),
  region: z.enum(regions).optional(),
  channel: z.enum(channels).optional(),
}).strict();
export type Query = z.infer<typeof querySchema>;
const parameters = { type: 'object', properties: {
  month: { type: 'string', pattern: '^\\d{4}-(0[1-9]|1[0-2])$' },
  region: { type: 'string', enum: [...regions] },
  channel: { type: 'string', enum: [...channels] },
}, required: ['month'], additionalProperties: false };
export const queryTool = { type: 'function', name: 'query_sales', description: '按月份、可选地区与渠道的交集只读查询课程记录，金额单位分，保留筛选条件和来源。', parameters, strict: false };
export const regionTool = { type: 'function', name: 'sales_by_region', description: '先筛月份及可选地区、渠道，再按地区汇总金额（分）、记录条数与商品件数，按金额降序返回来源。', parameters, strict: false };
export const comparisonQuerySchema = z.object({
  beforeMonth: querySchema.shape.month, afterMonth: querySchema.shape.month,
  region: querySchema.shape.region, channel: querySchema.shape.channel,
}).strict().refine(value => value.beforeMonth < value.afterMonth, { message: 'beforeMonth must precede afterMonth', path: ['afterMonth'] });
export type ComparisonQuery = z.infer<typeof comparisonQuerySchema>;
export const comparisonTool = { type: 'function', name: 'compare_sales', description: '先用 query_sales 取得同地区和渠道的两期事实，再按明确的 beforeMonth/afterMonth 计算差额与增长比值。基期0不计算增幅，缺事实或空集返回未完成。不能提供或改写金额。', parameters: { type: 'object', properties: {
  beforeMonth: parameters.properties.month, afterMonth: parameters.properties.month, region: parameters.properties.region, channel: parameters.properties.channel,
}, required: ['beforeMonth', 'afterMonth'], additionalProperties: false }, strict: false };
export const salesTools = [queryTool, regionTool, comparisonTool];
const money = z.number().int().nonnegative().max(Number.MAX_SAFE_INTEGER);
const provenance = { filters: querySchema, dataset: z.string().min(1), unit: z.literal('分') };
export const queryFactSchema = z.discriminatedUnion('status', [
  z.object({ status: z.literal('found'), amountCents: money, rowIds: z.array(z.string().min(1)).min(1), ...provenance }).strict(),
  z.object({ status: z.literal('empty'), amountCents: z.null(), rowIds: z.array(z.string()).length(0), ...provenance }).strict(),
]);
export type QueryFact = z.infer<typeof queryFactSchema>;
const groupSchema = z.object({ region: z.enum(regions), amountCents: money, rowCount: money, quantity: money, rowIds: z.array(z.string().min(1)).min(1) }).strict();
export const regionFactSchema = z.object({
  kind: z.literal('regions'), status: z.enum(['found', 'empty']), amountCents: money.nullable(),
  rowCount: money, quantity: money, rowIds: z.array(z.string().min(1)), groups: z.array(groupSchema), ...provenance,
}).strict();
export type RegionFact = z.infer<typeof regionFactSchema>;
export const comparisonFactSchema = z.object({
  kind: z.literal('comparison'), status: z.enum(['ready', 'zero_base', 'incomplete']),
  before: queryFactSchema.nullable(), after: queryFactSchema.nullable(),
  deltaCents: z.number().int().min(-Number.MAX_SAFE_INTEGER).max(Number.MAX_SAFE_INTEGER).nullable(), growthRate: z.number().finite().nullable(),
  reason: z.enum(['missing_fact', 'empty_period', 'zero_base']).nullable(), missingMonths: z.array(querySchema.shape.month),
  filters: comparisonQuerySchema, dataset: z.string().min(1).nullable(), unit: z.literal('分'), rowIds: z.array(z.string().min(1)),
}).strict();
export type ComparisonFact = z.infer<typeof comparisonFactSchema>;
export const factSchema = z.union([queryFactSchema, regionFactSchema, comparisonFactSchema]);
export type Fact = z.infer<typeof factSchema>;
export const callSchema = z.object({ type: z.literal('function_call'), call_id: z.string().regex(/^[A-Za-z0-9_-]{1,100}$/), name: z.string(), arguments: z.string() }).passthrough();
export type Call = z.infer<typeof callSchema>;
export type ToolResult = { ok: true; fact: Fact } | { ok: false; code: string };
export type Receipt = { callId: string; result: ToolResult };
export function queryKey(query: Query) { return JSON.stringify([query.month, query.region ?? null, query.channel ?? null]); }
export function factKey(fact: Fact): string {
  if ('kind' in fact && fact.kind === 'comparison') return JSON.stringify([
    fact.kind, fact.status, fact.before ? factKey(fact.before) : null, fact.after ? factKey(fact.after) : null,
    fact.deltaCents, fact.growthRate, fact.reason, [...fact.missingMonths].sort(),
    fact.filters.beforeMonth, fact.filters.afterMonth, fact.filters.region ?? null, fact.filters.channel ?? null,
    fact.dataset, fact.unit, [...fact.rowIds].sort(),
  ]);
  const base: unknown[] = [fact.status, fact.amountCents, [...fact.rowIds].sort(), queryKey(fact.filters), fact.dataset, fact.unit];
  if ('kind' in fact) base.push(fact.kind, fact.rowCount, fact.quantity, fact.groups.map(group => [group.region, group.amountCents, group.rowCount, group.quantity, [...group.rowIds].sort()]));
  return JSON.stringify(base);
}
export function validateCall(value: unknown) {
  const call = callSchema.parse(value);
  if (!salesTools.some(tool => tool.name === call.name)) return { call, error: 'unknown_tool' } as const;
  let decoded: unknown;
  try { decoded = JSON.parse(call.arguments); } catch { return { call, error: 'invalid_json' } as const; }
  const args = (call.name === comparisonTool.name ? comparisonQuerySchema : querySchema).safeParse(decoded);
  if (!args.success) return { call, error: 'invalid_arguments' } as const;
  return { call, args: args.data } as const;
}
`;

export const salesQuerySource = String.raw`import { z } from 'zod';
import { querySchema, regions, channels, type Query, type QueryFact, type RegionFact, type ComparisonQuery, type ComparisonFact, queryKey } from './sales-query-contract';

const rowSchema = z.object({
  id: z.string().min(1), month: querySchema.shape.month, region: z.enum(regions), channel: z.enum(channels), product: z.string().min(1),
  amountCents: z.number().int().nonnegative().max(Number.MAX_SAFE_INTEGER), quantity: z.number().int().nonnegative().max(Number.MAX_SAFE_INTEGER),
}).strict();
const datasetSchema = z.object({ dataset: z.string().min(1), rows: z.array(rowSchema), readError: z.boolean().optional(), failRegion: z.enum(regions).optional(), failMonth: querySchema.shape.month.optional() }).strict();
function selectedRows(input: unknown, query: Query) {
  const decoded = datasetSchema.safeParse(input);
  if (!decoded.success || decoded.data.readError || decoded.data.failRegion && decoded.data.failRegion === query.region || decoded.data.failMonth && decoded.data.failMonth === query.month) throw new Error('data_unavailable');
  const { dataset, rows } = decoded.data;
  if (new Set(rows.map(row => row.id)).size !== rows.length) throw new Error('data_unavailable');
  const selected = rows.filter(row => row.month === query.month && (query.region === undefined || row.region === query.region) && (query.channel === undefined || row.channel === query.channel));
  return { dataset, selected };
}
function sum(values: number[]) {
  const total = values.reduce((value, next) => value + next, 0);
  if (!Number.isSafeInteger(total)) throw new Error('data_unavailable');
  return total;
}
export function querySales(input: unknown, query: Query): QueryFact {
  const { dataset, selected } = selectedRows(input, query);
  const base = { filters: query, dataset, unit: '分' as const };
  if (!selected.length) return { ...base, status: 'empty', amountCents: null, rowIds: [] };
  return { ...base, status: 'found', amountCents: sum(selected.map(row => row.amountCents)), rowIds: selected.map(row => row.id) };
}
export function salesByRegion(input: unknown, query: Query): RegionFact {
  const { dataset, selected } = selectedRows(input, query);
  const grouped = new Map<string, { region: QueryFact['filters']['region'] & string; amountCents: number; rowCount: number; quantity: number; rowIds: string[] }>();
  for (const row of selected) {
    const group = grouped.get(row.region) ?? { region: row.region, amountCents: 0, rowCount: 0, quantity: 0, rowIds: [] };
    group.amountCents = sum([group.amountCents, row.amountCents]);
    group.rowCount += 1; group.quantity = sum([group.quantity, row.quantity]); group.rowIds.push(row.id);
    grouped.set(row.region, group);
  }
  const groups = [...grouped.values()].sort((a, b) => b.amountCents - a.amountCents || (a.region < b.region ? -1 : a.region > b.region ? 1 : 0));
  return { kind: 'regions', status: selected.length ? 'found' : 'empty', amountCents: selected.length ? sum(groups.map(group => group.amountCents)) : null,
    rowCount: selected.length, quantity: sum(groups.map(group => group.quantity)), rowIds: selected.map(row => row.id), groups, filters: query, dataset, unit: '分' };
}
export function compareSales(facts: readonly QueryFact[], query: ComparisonQuery): ComparisonFact {
  const find = (month: string) => facts.find(fact => queryKey(fact.filters) === queryKey({ month, ...(query.region !== undefined ? { region: query.region } : {}), ...(query.channel !== undefined ? { channel: query.channel } : {}) })) ?? null;
  const before = find(query.beforeMonth), after = find(query.afterMonth);
  if (before && after && before.dataset !== after.dataset) throw new Error('comparison_scope');
  const missingMonths = [!before || before.status === 'empty' ? query.beforeMonth : '', !after || after.status === 'empty' ? query.afterMonth : ''].filter(Boolean);
  const base = { kind: 'comparison' as const, before, after, filters: query, dataset: before?.dataset ?? after?.dataset ?? null, unit: '分' as const,
    rowIds: [...(before?.rowIds ?? []), ...(after?.rowIds ?? [])], missingMonths };
  if (!before || !after) return { ...base, status: 'incomplete', deltaCents: null, growthRate: null, reason: 'missing_fact' };
  if (before.status === 'empty' || after.status === 'empty') return { ...base, status: 'incomplete', deltaCents: null, growthRate: null, reason: 'empty_period' };
  const deltaCents = after.amountCents - before.amountCents;
  if (before.amountCents === 0) return { ...base, status: 'zero_base', deltaCents, growthRate: null, reason: 'zero_base' };
  return { ...base, status: 'ready', deltaCents, growthRate: deltaCents / before.amountCents, reason: null };
}
`;
export const salesQueryToolsSource = String.raw`import type { Adapters } from './contracts';
import { salesTools, queryTool, regionTool, comparisonTool, querySchema, comparisonQuerySchema, queryFactSchema, regionFactSchema, comparisonFactSchema, queryKey, validateCall, type Receipt, type QueryFact } from './sales-query-contract';
import { querySales, salesByRegion, compareSales } from './sales-query';
import { salesFixture } from './sales-data';

export function registerSales(adapters: Adapters) {
  const data = adapters.hasData ? adapters.data : salesFixture;
  const facts = new Map<string, QueryFact>();
  adapters.registerTool(queryTool.name, args => {
    const fact = queryFactSchema.parse(querySales(data, querySchema.parse(args)));
    facts.set(queryKey(fact.filters), fact);
    return fact;
  });
  if (salesTools.some(tool => tool.name === regionTool.name)) adapters.registerTool(regionTool.name, args => salesByRegion(data, querySchema.parse(args)));
  if (salesTools.some(tool => tool.name === comparisonTool.name)) adapters.registerTool(comparisonTool.name, args => compareSales([...facts.values()], comparisonQuerySchema.parse(args)));
}
export async function dispatch(value: unknown, adapters: Adapters): Promise<Receipt> {
  const validated = validateCall(value);
  const callId = validated.call.call_id;
  if ('error' in validated) return { callId, result: { ok: false, code: validated.error! } };
  try {
    const raw = await adapters.tool(validated.call.name, validated.args, callId);
    const schema = validated.call.name === queryTool.name ? queryFactSchema : validated.call.name === regionTool.name ? regionFactSchema : comparisonFactSchema;
    const fact = schema.safeParse(raw);
    return { callId, result: fact.success ? { ok: true, fact: fact.data } : { ok: false, code: 'invalid_result' } };
  } catch (error) { return { callId, result: { ok: false, code: error instanceof Error && error.message === 'comparison_scope' ? 'comparison_scope' : 'data_unavailable' } }; }
}
`;
