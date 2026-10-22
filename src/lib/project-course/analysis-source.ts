export const analysisContractSource = String.raw`import { z } from 'zod';
import { querySchema, queryTool, salesTools, regionFactSchema, type Query } from './sales-query-contract';


function sourceBytes(text: string) {
  let bytes = 0;
  for (const character of text) { const point = character.codePointAt(0)!; bytes += point <= 0x7f ? 1 : point <= 0x7ff ? 2 : point <= 0xffff ? 3 : 4; }
  return bytes;
}
export const analysisArgsSchema = z.object({ filters: querySchema, code: z.string().min(1).max(4096).refine(code => sourceBytes(code) <= 4096, 'analysis source exceeds 4 KB') }).strict();
export const analysisTool = { type: 'function', name: 'analyze_sales', description: '为指定月份和可选地区/渠道生成受限 TypeScript 分析。code 必须导出 analyze(data)，只能读取已筛选的冻结 data.rows，返回地区汇总 JSON：kind=regions、status、amountCents、rowCount、quantity、groups、rowIds、filters、dataset、unit；groups 按金额降序、同金额按地区名称排序，每组包含 region、amountCents、rowCount、quantity、rowIds。不得访问文件、网络、凭据或其它工具；空集金额为null，单位为分。实际执行后独立核对产物。', parameters: { type: 'object', properties: { filters: queryTool.parameters, code: { type: 'string', minLength: 1, maxLength: 4096 } }, required: ['filters','code'], additionalProperties: false }, strict: false };

export const analysisTools = [...salesTools, analysisTool];

export interface AnalysisData {
  dataset: string; filters: Query;
  rows: { id: string; month: string; region: string; channel: 'online' | 'offline'; product: string; amountCents: number; quantity: number }[];
}
export interface AnalysisExecution {
  status: 'completed' | 'failed' | 'limited' | 'stopped';
  snapshot: { id: string; code: string; sourceDigest: string };
  artifact?: { id: string; name: string; mediaType: string; content: string; sha256: string };
  failure?: { kind: 'compile' | 'runtime' | 'resource' | 'cancel'; code: string; message: string; source?: { file?: string; line: number; column: number } };
}
export interface AnalysisContext {
  callId: string;
  analyze(request: { code: string; data: AnalysisData; name: string }): Promise<AnalysisExecution>;
}
export const analysisReceiptSchema = z.discriminatedUnion('ok', [
  z.object({ ok: z.literal(true), fact: regionFactSchema, artifact: z.object({ id: z.string(), name: z.literal('sales-analysis.json'), sha256: z.string().regex(/^[a-f0-9]{64}$/) }).strict() }).strict(),
  z.object({ ok: z.literal(false), code: z.string(), analysisId: z.string().optional(), failure: z.unknown().optional() }).strict(),
]);
`;

export const analysisToolSource = String.raw`import { salesByRegion } from './sales-query';
import { callSchema, regionFactSchema, factKey, type Receipt } from './sales-query-contract';
import { analysisArgsSchema, analysisTool, analysisReceiptSchema, type AnalysisData, type AnalysisContext } from './analysis-contract';
import { dispatch as dispatchSales } from './tools';
import type { Adapters } from './contracts';
import { salesFixture } from './sales-data';

export function registerAnalysis(adapters: Adapters) {
  const source = adapters.hasData ? adapters.data : salesFixture;
  adapters.registerTool(analysisTool.name, async (args: unknown, context?: AnalysisContext) => {
    if (!context?.analyze) throw new Error('analysis_unavailable');
    const { code, filters } = analysisArgsSchema.parse(args);
    // The existing query independently validates data and determines the permitted rows.
    const expected = salesByRegion(source, filters);
    const allowed = new Set(expected.rowIds);
    const rows = (source as { rows: AnalysisData['rows'] }).rows.filter(row => allowed.has(row.id)).map(row => ({ id: row.id, month: row.month, region: row.region, channel: row.channel, product: row.product, amountCents: row.amountCents, quantity: row.quantity }));
    const execution = await context.analyze({ code, data: { dataset: expected.dataset, filters: expected.filters, rows }, name: 'sales-analysis.json' });
    if (execution.status !== 'completed') return { ok: false, code: execution.failure?.code ?? 'analysis_failed', analysisId: execution.snapshot.id, failure: execution.failure };
    const artifact = execution.artifact;
    const invalid = (message: string, fields: string[]) => ({ ok: false, code: 'analysis_validation', analysisId: execution.snapshot.id, failure: { kind: 'validation', code: 'analysis_validation', message, fields } });
    if (!artifact || artifact.name !== 'sales-analysis.json' || artifact.mediaType !== 'application/json' || !/^[a-f0-9]{64}$/.test(artifact.sha256)) return invalid('没有可读取的 JSON 产物', ['artifact']);
    let value: unknown;
    try { value = JSON.parse(artifact.content); } catch { return invalid('产物不是 JSON', ['artifact.content']); }
    const parsed = regionFactSchema.safeParse(value);
    if (!parsed.success) return invalid('产物字段不符合地区汇总契约', parsed.error.issues.map(issue => issue.path.join('.')));
    if (factKey(parsed.data) !== factKey(expected)) return invalid('产物的条件、金额或来源与允许记录不一致', ['filters','amountCents','rowCount','quantity','groups','unit','rowIds','dataset','status']);
    return { ok: true, fact: parsed.data, artifact: { id: artifact.id, name: artifact.name, sha256: artifact.sha256 } };
  });
}

export async function dispatch(value: unknown, adapters: Adapters): Promise<Receipt> {
  const call = callSchema.parse(value), callId = call.call_id;
  if (call.name !== analysisTool.name) return dispatchSales(value, adapters);
  let decoded: unknown;
  try { decoded = JSON.parse(call.arguments); } catch { return { callId, result: { ok: false, code: 'invalid_json' } }; }
  const args = analysisArgsSchema.safeParse(decoded);
  if (!args.success) return { callId, result: { ok: false, code: 'invalid_arguments' } };
  try {
    const parsed = analysisReceiptSchema.safeParse(await adapters.tool(call.name, args.data, callId));
    return { callId, result: parsed.success ? parsed.data : { ok: false, code: 'invalid_result' } };
  } catch { return { callId, result: { ok: false, code: 'analysis_failed' } }; }
}
`;
