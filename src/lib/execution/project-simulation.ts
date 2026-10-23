import {simulateRetryFailure} from './retry-simulation';
import { hostileScenarios,simulateHostileResponse } from './hostile-simulation';
import { repairScenarios, simulateAnalysisRepairResponse } from './analysis-repair-simulation';
import { analysisScenarios, simulateAnalysisResponse } from './analysis-simulation';
import { simulateReport } from './report-simulation';
import { simulateSalesQueryResponse, supportsSalesQuery } from './sales-query-simulation';
import { prepareContextSimulation } from './context-simulation';
import { simulateSalesResponse } from './sales-simulation';
import { ModelError } from '../models/config';
import type { ModelHandler, ProjectScenario } from './types';

// This echo scenario verifies request plumbing, not a language model's understanding.
export async function simulateProjectModel(request: Parameters<ModelHandler>[0], context: Parameters<ModelHandler>[1], scenario: ProjectScenario = 'normal') {
  const { signal, onDelta } = context;
  if(simulateRetryFailure(request,scenario))scenario='normal';
  const report = simulateReport(request,scenario);
  if(report) { if(signal.aborted)throw new Error('stopped'); if(request.stream) {onDelta(report.output_text.slice(0,20));onDelta(report.output_text.slice(20));} return report; }
  if(scenario==='hostile-wrong-amount')scenario='normal';
  if(scenario.startsWith('report-')) scenario='normal';
  const documentInjection=scenario==='mcp-document-injection';
  if(documentInjection)scenario='tool-changed-id';
  if(scenario==='mcp-page-injection')scenario='tool-unknown';
  // MCP faults affect the protocol adapter; the simulated model still follows actual receipts.
  if(scenario==='mcp-poisoned-description')scenario='tool-unknown';
  if (['mcp-circuit-down','mcp-circuit-recover','mcp-circuit-region','mcp-slow-query','mcp-wrong-scope','mcp-wrong-dataset','mcp-poisoned-result','mcp-protocol-error','mcp-disconnect','mcp-no-tools','mcp-text-only','mcp-conflicting-result','mcp-tool-failure'].includes(scenario)) scenario = 'normal';
  if (scenario.startsWith('model-')) {
    if (signal.aborted) throw new ModelError('stopped');
    if (scenario === 'model-authentication') throw new ModelError('authentication');
    if (scenario === 'model-permission') throw new ModelError('permission');
    if (scenario === 'model-balance') throw new ModelError('balance');
    if (scenario === 'model-timeout') throw new ModelError('timeout');
    if (scenario === 'model-network') throw new ModelError('network');
    if (scenario === 'model-response-format') throw new ModelError('response_format');
    if (scenario === 'model-rate-limit-wait') throw new ModelError('rate_limit', { retryAfterMs: 100, remainingMs: 5000 });
    if (scenario === 'model-rate-limit-exhausted') throw new ModelError('rate_limit', { retryAfterMs: 5000, remainingMs: 5000 });
    if (scenario === 'model-rate-limit-long') throw new ModelError('rate_limit', { retryAfterMs: 6000, remainingMs: 5000 });
    if (scenario === 'model-rate-limit-unknown') throw new ModelError('rate_limit', { remainingMs: 5000 });
  }

  if (![...hostileScenarios, ...repairScenarios, ...analysisScenarios, 'query-duplicate-requests', 'normal', 'stream-start-failure', 'stream-interrupted', 'structured-alternate', 'structured-bad-json', 'structured-negative', 'structured-string', 'structured-missing', 'structured-decimal', 'structured-empty', 'structured-unsafe', 'loop-many-tools', 'query-invalid-channel', 'loop-slow-final', 'loop-empty', 'loop-duplicate-id', 'loop-reused-id', 'loop-no-final', 'loop-reversed', 'loop-sequential', 'tool-changed-id', 'tool-unknown', 'tool-prototype', 'tool-bad-json', 'tool-missing-month', 'tool-bad-month', 'tool-bad-region', 'tool-extra-args', 'tool-wrong-fact', 'tool-bad-final'].includes(scenario)) throw new Error('simulation_scope：未知模拟场景');
  if (signal.aborted) throw new Error('已主动停止');
  const prepared = prepareContextSimulation(request);
  const simulated = prepared.request;
  if(scenario==='query-duplicate-requests'&&!supportsSalesQuery(simulated.tools??[]))throw new Error('simulation_scope：重复查询场景需要当前工程提供销售查询工具');
  let sales = simulateHostileResponse(request,scenario) ?? prepared.response ?? simulateAnalysisRepairResponse(simulated, scenario) ?? simulateAnalysisResponse(simulated, scenario) ?? (simulated.tools?.length && (Array.isArray(simulated.input) || !String(simulated.input).trim().startsWith('{')) ? (supportsSalesQuery(simulated.tools) ? simulateSalesQueryResponse(simulated, scenario) : simulateSalesResponse(simulated, scenario)) : undefined);
  // Named document fixture deliberately makes the simulated model try the forbidden month.
  if(documentInjection&&sales)sales={...sales,output:sales.output.map(item=>item.type==='function_call'&&item.name==='query_sales'?{...item,arguments:JSON.stringify({...JSON.parse(String(item.arguments)),month:'2026-11'})}:item)};
  if (!sales && scenario.startsWith('loop-')) throw new Error('simulation_scope：循环场景需要当前工程提供查询工具');
  if (!sales && (typeof simulated.input !== 'string' || simulated.tools?.length && !String(simulated.input).trim().startsWith('{'))) throw new Error('simulation_scope：本场景只支持文本请求');
  let answer = `模拟回答：${simulated.input}${request.instructions ? `\n收到的指令：${request.instructions}` : ''}`;
  if (sales) answer = sales.output_text;
  else if (request.instructions?.toUpperCase().includes('JSON')) {
    // Literal JSON echo and named faults test parsing, not fact extraction or model quality.
    answer = String(simulated.input);
    const alternate = { region: '东北', amountCents: 72000, source: 'response-72' };
    const samples: Partial<Record<ProjectScenario, string>> = {
      'structured-alternate': JSON.stringify(alternate),
      'structured-bad-json': '{"amountCents":',
      'structured-negative': JSON.stringify({ ...alternate, amountCents: -1 }),
      'structured-string': JSON.stringify({ ...alternate, amountCents: '72000' }),
      'structured-missing': JSON.stringify({ region: '东北', amountCents: 72000 }),
      'structured-decimal': JSON.stringify({ ...alternate, amountCents: 1.5 }),
      'structured-empty': JSON.stringify({ ...alternate, source: '' }),
      'structured-unsafe': JSON.stringify({ ...alternate, amountCents: 9007199254740992 }),
    };
    if (scenario.startsWith('structured-')) {
      if (!Object.hasOwn(samples, scenario)) throw new Error('simulation_scope：未提供这个结构化输出场景');
      answer = samples[scenario]!;
    }
  } else if (scenario.startsWith('structured-')) throw new Error('simulation_scope：这个场景需要销售摘要 JSON 请求');
  if (request.stream) {
    const characters = Array.from(answer);
    const chunkSize = sales ? Math.max(1, Math.ceil(characters.length / 4)) : Math.max(1, Math.min(12, Math.ceil(characters.length / 4)));
    for (let offset = 0; offset < characters.length; offset += chunkSize) {
      await new Promise<void>((resolve, reject) => {
        const stop = () => { clearTimeout(timer); reject(new Error('已主动停止')); };
        const timer = setTimeout(() => { signal.removeEventListener('abort', stop); resolve(); }, scenario === 'loop-slow-final' && Array.isArray(simulated.input) && simulated.input.some(item => item !== null && typeof item === 'object' && 'type' in item && item.type === 'function_call_output') && offset === 0 ? 6000 : sales ? 30 : 120);
        signal.addEventListener('abort', stop, { once: true });
        if (signal.aborted) stop();
      });
      if (scenario === 'stream-start-failure' || scenario === 'stream-interrupted' && offset >= chunkSize * 2) throw new Error('stream_disconnected：模拟传输断开');
      onDelta(characters.slice(offset, offset + chunkSize).join(''));
    }
  }
  return sales ?? { output_text: answer, output: [{ type: 'message', role: 'assistant', content: [{ type: 'output_text', text: answer }] }] };
}
