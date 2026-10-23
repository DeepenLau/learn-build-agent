export const reportSource = String.raw`import { z } from 'zod';
import type { Adapters } from './contracts';
import { factSchema, factKey, type Fact } from './sales-query-contract';
import { answerQuestion, type QuestionOptions } from './conversation';
import { buildReportRequest } from './report-preference';
import { streamAnswer } from './model';

export const reportSchema = z.object({
  title: z.string().min(1).max(120),
  body: z.string().min(1).max(6000),
  facts: z.array(factSchema).min(1).max(20),
}).strict();
export type Report = z.infer<typeof reportSchema>;

export function parseReport(text: string, expected: readonly Fact[]): Report {
  let decoded: unknown;
  try { decoded = JSON.parse(text); } catch { throw new Error('report_json：报告不是合法 JSON'); }
  const parsed = reportSchema.safeParse(decoded);
  if (!parsed.success) throw new Error('report_schema：报告标题、正文或事实字段不符合约定');
  const actual = parsed.data.facts.map(factKey).sort();
  const wanted = expected.map(factKey).sort();
  if (JSON.stringify(actual) !== JSON.stringify(wanted)) throw new Error('report_facts：金额、筛选范围或来源与查询事实不一致');
  return parsed.data;
}

export async function generateReport(question: string, adapters: Adapters, instructions: string, options?: QuestionOptions) {
  const result = await answerQuestion(question, adapters, instructions, options);
  if (!('facts' in result) || !result.facts.length || result.errors.length || result.facts.some(fact => 'kind' in fact && fact.kind === 'comparison' && fact.status === 'incomplete')) {
    throw new Error('report_incomplete：查询事实不足，请先处理工具失败或缺失的比较期间');
  }
  return composeReport(question,result.facts,adapters);
}

export async function composeReport(question:string,facts:Fact[],adapters:Adapters) {
  const request = await buildReportRequest({task:'compose-report',question,facts}, adapters, reportInstructions);
  const response = await streamAnswer(request, adapters);
  const report = parseReport(response.output_text, facts);
  return { report, expected: facts };
}

export const reportInstructions = '依据给定 facts 写报告，只输出 JSON：{title:非空标题,body:报告正文,facts:原样事实数组}。正文由你撰写，保留单位与筛选范围，不推测未经查询的原因；基期为零时说明无法计算增幅。不得改写金额、范围或来源。程序仅核对事实字段，正文表达仍需用户审读。';
`;
