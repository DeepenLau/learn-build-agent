import type { ProjectSource } from '../execution/types';

export const analysisHistorySource = String.raw`import { z } from 'zod';
import { callSchema, querySchema, regionFactSchema, factKey } from './sales-query-contract';
import { validateTurn } from './context-session';

const artifactSchema = z.object({ id: z.string().min(1), name: z.literal('sales-analysis.json'), sha256: z.string().regex(/^[a-f0-9]{64}$/) }).strict();
const digest = z.string().regex(/^[a-f0-9]{64}$/);
const originalSchema = z.object({ callId: callSchema.shape.call_id, filters: querySchema, analysisId: z.string().min(1), baseDigest: digest, code: z.string().min(1), expected: regionFactSchema }).strict();
const reviewSchema = z.object({ before: z.string().min(1), after: z.string().min(1), accepted: z.literal(true), change: z.object({ line: z.number().int().positive(), before: z.string().min(1).max(200), after: z.string().max(200) }).strict() }).strict();
export const analysisEvidenceSchema = z.discriminatedUnion('kind', [
  z.object({ kind: z.literal('analysis'), artifact: artifactSchema }).strict(),
  z.object({ kind: z.literal('repair'), artifact: artifactSchema, original: originalSchema, review: reviewSchema }).strict(),
]);
const filtersSchema = z.object({ filters: querySchema }).strict();
const argumentsSchema = filtersSchema.extend({ code: z.string().min(1).max(4096) });
const successSchema = z.object({ ok: z.literal(true), fact: regionFactSchema, artifact: artifactSchema }).strict();
const patchSchema = z.object({ analysisId: z.string().min(1), baseDigest: digest, target: z.literal('analysis.ts'), find: z.string().min(1).max(200), replace: z.string().max(200) }).strict();
type Call = z.infer<typeof callSchema>;
export const isAnalysisCall = (call: { name?: unknown }) => call.name === 'analyze_sales' || call.name === 'repair_analysis';
export function analysisCallIds(items: unknown[]) {
  return new Set(items.filter((item): item is Call => !!item && typeof item === 'object' && 'type' in item && item.type === 'function_call' && 'name' in item && isAnalysisCall(item)).map(item => item.call_id));
}
export function checkAnalysisEvidence(call: Call, fact: unknown, proof: unknown) {
  const checked = analysisEvidenceSchema.parse(proof), current = regionFactSchema.parse(fact);
  let filters;
  if (checked.kind === 'analysis' && call.name === 'analyze_sales') filters = filtersSchema.parse(JSON.parse(call.arguments)).filters;
  else if (checked.kind === 'repair' && call.name === 'repair_analysis') {
    const patch = patchSchema.parse(JSON.parse(call.arguments)), original = checked.original, review = checked.review;
    if (patch.analysisId !== original.analysisId || patch.baseDigest !== original.baseDigest || original.callId === call.call_id || review.before !== original.analysisId || review.after === review.before || review.after !== checked.artifact.id || review.change.before !== patch.find || review.change.after !== patch.replace || patch.find === patch.replace || /[\n\r\u2028\u2029]/.test(patch.find + patch.replace) || factKey(current) !== factKey(original.expected)) throw new Error('summary_error：修复与原失败、片段或产物不匹配');
    filters = original.filters;
  } else throw new Error('summary_error：分析来源类型与调用不匹配');
  if (JSON.stringify(filters) !== JSON.stringify(current.filters)) throw new Error('summary_error：分析范围与来源事实不一致');
}
export function analysisEvidenceFromTurn(turn: { id: string; items: unknown[] }) {
  validateTurn(turn.items);
  const evidence: { turnId: string; question: string; call: Call; fact: z.infer<typeof regionFactSchema>; analysis: z.infer<typeof analysisEvidenceSchema> }[] = [];
  const unresolved: string[] = [];
  const calls = new Map<string, Call>();
  const callPositions = new Map<string, number>(), failures = new Set<string>();
  const pending = new Map<string, { original: z.infer<typeof originalSchema>; readyAt: number }>();
  for (const [index, item] of (turn.items as Record<string, unknown>[]).entries()) {
    if (item.type === 'function_call') { const call = callSchema.parse(item); calls.set(call.call_id, call); callPositions.set(call.call_id, index); continue; }
    if (item.type !== 'function_call_output') continue;
    const call = calls.get(String(item.call_id));
    if (!call || !isAnalysisCall(call)) continue;
    let result: Record<string, unknown>;
    try { result = JSON.parse(String(item.output)); } catch { unresolved.push('invalid_receipt'); failures.add(call.call_id); continue; }
    if (!result || result.ok !== true) {
      unresolved.push(String(result?.code ?? 'unconfirmed')); failures.add(call.call_id);
      if (call.name === 'repair_analysis') {
        try { const patch = patchSchema.safeParse(JSON.parse(call.arguments)); if (patch.success) pending.delete(patch.data.analysisId); } catch { /* An invalid request never consumed a repair target. */ }
      }
      if (call.name === 'analyze_sales' && result?.repair) {
        const args = argumentsSchema.parse(JSON.parse(call.arguments));
        const failed = z.object({ ok: z.literal(false), code: z.string().min(1), analysisId: z.string().min(1), repair: z.object({ analysisId: z.string().min(1), baseDigest: digest, kind: z.enum(['compile','runtime','validation']), goal: z.object({ current: regionFactSchema }) }) }).parse(result);
        if (failed.analysisId !== failed.repair.analysisId || pending.has(failed.analysisId)) throw new Error('summary_error：原分析身份不唯一');
        const original = originalSchema.parse({ callId: call.call_id, filters: args.filters, analysisId: failed.analysisId, baseDigest: failed.repair.baseDigest, code: failed.code, expected: failed.repair.goal.current });
        if (JSON.stringify(original.filters) !== JSON.stringify(original.expected.filters)) throw new Error('summary_error：原分析范围与目标不一致');
        pending.set(original.analysisId, { original, readyAt: index });
      }
      continue;
    }
    let compactCall: Call = { type: 'function_call', call_id: call.call_id, name: call.name, arguments: call.arguments };
    let receipt: z.infer<typeof successSchema>;
    let analysis: z.infer<typeof analysisEvidenceSchema>;
    if (call.name === 'analyze_sales') {
      const args = argumentsSchema.parse(JSON.parse(call.arguments));
      receipt = successSchema.parse(result);
      compactCall = { ...compactCall, arguments: JSON.stringify({ filters: args.filters }) };
      analysis = { kind: 'analysis', artifact: receipt.artifact };
    } else {
      const patch = patchSchema.parse(JSON.parse(call.arguments)), saved = pending.get(patch.analysisId);
      if (!saved || saved.readyAt >= callPositions.get(call.call_id)!) throw new Error('summary_error：修复缺少同轮先前失败');
      const repaired = successSchema.extend({ review: reviewSchema }).parse(result);
      receipt = { ok: true, fact: repaired.fact, artifact: repaired.artifact };
      analysis = { kind: 'repair', artifact: repaired.artifact, original: saved.original, review: repaired.review };
      pending.delete(patch.analysisId);
      failures.delete(saved.original.callId);
    }
    checkAnalysisEvidence(compactCall, receipt.fact, analysis);
    evidence.push({ turnId: turn.id, question: String((turn.items[0] as { content?: unknown }).content ?? ''), call: compactCall, fact: receipt.fact, analysis });
  }
  return { evidence, unresolved, latestUnresolved: failures.size > 0 };
}
`;

function replace(source: string, before: string, after: string) {
  if (!source.includes(before)) throw new Error('Missing analysis history composition point: ' + before);
  return source.replace(before, after);
}

// Compose provided source modules; learner projects keep the resulting editable files.
export function withAnalysisContext(files: ProjectSource['files']): ProjectSource['files'] {
  if (files['src/context-summary.ts'].includes("from './analysis-history'")) return { ...files };
  let summary = "import { analysisEvidenceSchema, analysisEvidenceFromTurn, checkAnalysisEvidence, isAnalysisCall } from './analysis-history';\n" + files['src/context-summary.ts'];
  summary = replace(summary, 'call: callSchema, fact: factSchema', 'call: callSchema, fact: factSchema, analysis: analysisEvidenceSchema.optional()');
  summary = replace(summary, 'const evidence = evidenceSchema.parse(value), validated = validateCall(evidence.call);', "const evidence = evidenceSchema.parse(value);\n  if (isAnalysisCall(evidence.call)) { checkAnalysisEvidence(evidence.call, evidence.fact, evidence.analysis); return evidence; }\n  if (evidence.analysis) throw new Error('summary_error：销售调用不能携带分析来源');\n  const validated = validateCall(evidence.call);");
  summary = replace(summary, 'const evidence: Evidence[] = [], unresolved: string[] = [];', 'const analysis = analysisEvidenceFromTurn(turn);\n  const evidence: Evidence[] = analysis.evidence.map(checkedEvidence), unresolved: string[] = [];');
  summary = replace(summary, "if (!call) throw new Error('summary_error：孤立回执不能进入摘要');", "if (!call) throw new Error('summary_error：孤立回执不能进入摘要');\n    if (isAnalysisCall(call)) continue;");
  summary = replace(summary, 'return { evidence, unresolved };', 'return { evidence, unresolved: [...analysis.unresolved, ...unresolved], latestUnresolved: analysis.latestUnresolved || unresolved.length > 0 };');
  summary = replace(summary, 'latestUnresolved = extracted.unresolved.length > 0;', 'latestUnresolved = extracted.latestUnresolved;');
  summary = replace(summary, "item.call.name === 'query_sales'", "(item.call.name === 'query_sales' || isAnalysisCall(item.call))");
  let compact = "import { analysisCallIds } from './analysis-history';\n" + files['src/context-compact.ts'];
  compact = replace(compact, '  return items.map(value => {', '  const analysisCalls = analysisCallIds(items);\n  return items.map(value => {');
  compact = replace(compact, '    let result:', "    if ('call_id' in value && analysisCalls.has(String(value.call_id))) return value;\n    let result:");
  return { ...files, 'src/analysis-history.ts': analysisHistorySource, 'src/context-summary.ts': summary, 'src/context-compact.ts': compact };
}
