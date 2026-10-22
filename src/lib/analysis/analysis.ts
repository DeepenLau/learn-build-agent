import { reportDigest, reportIdentity } from '../project-course/report-store';
import type { ProjectSource, SandboxResult } from '../execution/types';
import type { AnalysisData, AnalysisRequest, AnalysisResult, AnalysisSnapshot } from './types';

const record = (value: unknown): Record<string, unknown> => value && typeof value === 'object' && !Array.isArray(value) ? value as Record<string, unknown> : {};
const exact = (value: Record<string, unknown>, keys: string[]) => Object.keys(value).every(key => keys.includes(key));
const smallText = (value: unknown) => typeof value === 'string' && value.length > 0 && value.length <= 120;
export function readAnalysisRequest(value: unknown): AnalysisRequest {
  const request = record(value), data = record(request.data), filters = record(data.filters);
  if (!exact(request, ['code','data','name']) || typeof request.code !== 'string' || !request.code.trim() || new TextEncoder().encode(request.code).length > 4096 || typeof request.name !== 'string' || !/^[a-zA-Z0-9][a-zA-Z0-9_-]{0,63}\.json$/.test(request.name)) throw new Error('analysis_input：需要受限 TS 片段和 JSON 文件名');
  if (!exact(data, ['dataset','filters','rows']) || !smallText(data.dataset) || !exact(filters, ['month','region','channel']) || typeof filters.month !== 'string' || !/^\d{4}-(0[1-9]|1[0-2])$/.test(filters.month) || filters.region !== undefined && !smallText(filters.region) || filters.channel !== undefined && !['online','offline'].includes(String(filters.channel)) || !Array.isArray(data.rows) || data.rows.length > 64 || new TextEncoder().encode(JSON.stringify(data)).length > 8000) throw new Error('analysis_input：任务数据或范围无效');
  const ids = new Set();
  for (const value of data.rows) {
    const row = record(value);
    if (!exact(row, ['id','month','region','channel','product','amountCents','quantity']) || !smallText(row.id) || ids.has(row.id) || row.month !== filters.month || !smallText(row.region) || !['online','offline'].includes(String(row.channel)) || !smallText(row.product) || filters.region !== undefined && row.region !== filters.region || filters.channel !== undefined && row.channel !== filters.channel || !Number.isSafeInteger(row.amountCents) || Number(row.amountCents) < 0 || !Number.isSafeInteger(row.quantity) || Number(row.quantity) < 0) throw new Error('analysis_input：记录超出允许范围或字段无效');
    ids.add(row.id);
  }
  return { code: request.code, name: request.name, data: structuredClone(data) as unknown as AnalysisData };
}
export async function prepareAnalysis(value: unknown, id: string) {
  const request = readAnalysisRequest(value);
  const project: ProjectSource = { id: 'analysis-fragment', version: '1', entry: 'analysis.ts', files: { 'analysis.ts': request.code } };
  const snapshot: AnalysisSnapshot = { id, file: 'analysis.ts', code: request.code, sourceDigest: (await reportIdentity(project)).sourceDigest, dataDigest: await reportDigest(request.data), dataset: request.data.dataset, filters: request.data.filters, rowCount: request.data.rows.length };
  return { request, project, snapshot };
}
export async function analysisResult(snapshot: AnalysisSnapshot, name: string, result: SandboxResult): Promise<AnalysisResult> {
  if (result.status !== 'completed') return { snapshot, status: result.status, failure: result.failure ?? { kind: result.status === 'stopped' ? 'cancel' : result.status === 'limited' ? 'resource' : 'runtime', code: 'analysis_failed', message: result.error ?? '分析未完成', source: result.source } };
  const content = JSON.stringify(result.value, null, 2) + '\n';
  const sha256 = Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(content)))).map(byte => byte.toString(16).padStart(2, '0')).join('');
  return { snapshot, status: 'completed', artifact: { id: snapshot.id, name, mediaType: 'application/json', content, sha256 } };
}
