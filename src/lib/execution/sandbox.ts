import {McpBoundaryError,isMcpErrorCode} from '../mcp/types';
import { waitForDuration } from './wait';
import { prepareAnalysis, analysisResult } from '../analysis/analysis';
import type { AnalysisResult } from '../analysis/types';
import { readConversationSnapshot } from '../project-course/context-snapshot';
import { mcpQueryEntry } from '../mcp/query-entry';
import { mcpScenario } from '../mcp/types';
import { createMemoryMcp } from '../mcp/memory';
import type { McpConnection } from '../mcp/types';
import { readProjectSource, ProjectSourceLimitError } from '../project-course/source';
import { ModelError, modelErrorCode, modelErrorTiming } from '../models/config';
import { getQuickJS, newQuickJSWASMModule, newVariant, RELEASE_SYNC, type QuickJSDeferredPromise, type QuickJSHandle } from 'quickjs-emscripten';
import { TraceMap, originalPositionFor } from '@jridgewell/trace-mapping';
import ts from 'typescript';
import { zodSource } from './generated/zod-source';
import { simulateIntro } from './intro-simulation';
import { compileProject, ProjectCompileError } from './project';
import type { ConversationSnapshot, ExecutionOptions, ModelRequest, ModelResponse, SandboxRequest, SandboxResult, SourceLocation, TraceEvent } from './types';

const browserEngine = typeof window === 'undefined' && typeof self !== 'undefined';
let engine: ReturnType<typeof getQuickJS>;
const bounded = (value: number | undefined, fallback: number, maximum: number) => Number.isFinite(value) && value! > 0 ? Math.min(Math.floor(value!), maximum) : fallback;
const bytes = (text: string) => new TextEncoder().encode(text).length;
const serialize = (value: unknown) => JSON.stringify(value) ?? 'null';

export async function executeSandbox(request: SandboxRequest, options: ExecutionOptions = {}): Promise<SandboxResult> {
  request = structuredClone(request);
  const started = Date.now();
  const runId = request.runId ?? crypto.randomUUID();
  const logs: string[] = [], events: TraceEvent[] = [];
  let savedConversation: ConversationSnapshot | undefined;
  const budget = { timeMs: bounded(request.budget?.timeMs, 1500, 15000), outputChars: bounded(request.budget?.outputChars, 8000, 32000), memoryBytes: bounded(request.budget?.memoryBytes, 16 * 1024 * 1024, 32 * 1024 * 1024), maxSteps: bounded(request.budget?.maxSteps, 24, 64), maxRequests: bounded(request.budget?.maxRequests, 8, 16), maxOutputTokens: bounded(request.budget?.maxOutputTokens, 4000, 16000) };
  let deadline = started + budget.timeMs;
  let maxAnalysisAttempts = 2;
  const controller = new AbortController();
  let failureSource: SourceLocation | undefined;
  let alive = true, limited = '', outputChars = 0, outputTokens = 0, steps = 0, requests = 0, outputText = '';
  const abort = () => controller.abort();
  const finish = (result: Omit<SandboxResult, 'logs' | 'elapsedMs'>): SandboxResult => ({ ...result, logs, events, outputText, elapsedMs: Date.now() - started });
  function ensureActive() {
    if (!alive || controller.signal.aborted) throw new Error('已主动停止');
    if (Date.now() >= deadline && !limited) limited = '总运行时间已达到上限';
    if (limited) throw new Error(limited);
  }
  function limit(message: string): never { limited ||= message; throw new Error(limited); }
  function charge(text: string) {
    if (outputChars + text.length > budget.outputChars) limit('输出字符数已达到上限');
    outputChars += text.length;
  }
  // 记录宿主调用时的完整调用链，供轨迹回放定位到循环代码而不是最内层的适配函数。
  const callStacks = new WeakMap<SourceLocation, SourceLocation[]>();
  function emit(event: Omit<TraceEvent, 'runId' | 'sequence' | 'id' | 'elapsedMs'>) {
    if (!alive) return;
    if (events.length >= 511 && event.kind !== 'error') limit('执行事件数量已达到上限');
    if (events.length >= 512) { limited ||= '执行事件数量已达到上限'; return; }
    const sequence = events.length + 1;
    const stack = event.source ? callStacks.get(event.source) : undefined;
    const item = { ...event, ...(stack && stack.length > 1 ? { stack } : {}), runId, sequence, id: `${runId}:${sequence}`, elapsedMs: Date.now() - started };
    events.push(item); options.onEvent?.(item);
  }
  function reserve(model = false) {
    ensureActive();
    if (steps >= budget.maxSteps) limit('执行步数已达到上限');
    if (model && requests >= budget.maxRequests) limit('模型请求次数已达到上限');
    steps++; if (model) requests++;
  }
  async function delay(ms = 30, signal = controller.signal) {
    if (signal.aborted) throw new Error('请求已停止');
    ensureActive();
    await new Promise<void>((resolve, reject) => {
      const stop = () => { clearTimeout(timer); reject(new Error('已主动停止')); };
      const timer = setTimeout(() => { signal.removeEventListener('abort', stop); resolve(); }, Math.min(Math.max(ms, 0), 1000));
      signal.addEventListener('abort', stop, { once: true });
    });
    ensureActive();
  }
  if (request.project !== undefined) {
    try { request.project = readProjectSource(request.project); }
    catch (error) { return finish({ status: error instanceof ProjectSourceLimitError ? 'limited' : 'failed', error: error instanceof Error ? error.message : '工程格式无效', errorKind: 'execution' }); }
  } else if (request.code.length > 100_000) return finish({ status: 'limited', error: '代码超过 100 KB 上限' });
  if (request.conversation !== undefined) {
    try { if (!request.project) throw new Error('session_error：旧单脚本没有会话接口'); request.conversation = readConversationSnapshot(request.conversation); }
    catch (error) { return finish({ status: 'failed', error: error instanceof Error ? error.message : 'session_error', errorKind: 'execution' }); }
  }
  options.signal?.addEventListener('abort', abort, { once: true });
  if (options.signal?.aborted) abort();
  engine ??= browserEngine ? newQuickJSWASMModule(newVariant(RELEASE_SYNC, { wasmLocation: '/runtime/quickjs.wasm' })) : getQuickJS();
  const QuickJS = await engine;
  const runtime = QuickJS.newRuntime();
  runtime.setMemoryLimit(budget.memoryBytes); runtime.setMaxStackSize(512 * 1024);
  runtime.setInterruptHandler(() => !!limited || controller.signal.aborted || Date.now() >= deadline);
  const vm = runtime.newContext();
  let wakeJobs: (() => void) | undefined;
  let yieldChannel: MessageChannel | undefined;
  const pending = new Set<QuickJSDeferredPromise>();
  const streams = new Map<string, { queue: string[]; done: boolean; response?: ModelResponse; error?: Error; closed: boolean; controller: AbortController }>();
  let activeAnalysis: Promise<AnalysisResult> | undefined;
  let analysisAttempts = 0;
  const analysisInputs = new Map<string, Awaited<ReturnType<typeof prepareAnalysis>>>();
  let analysisInvoke: QuickJSHandle | undefined;
  let stringifyString: QuickJSHandle | undefined;
  let ownedMcp: Promise<McpConnection> | undefined;
  const completedTools = new Map<string,{name:string;value:unknown}>();
  const guestCalls = new Map<string, { name: string; callId: string; started: number; source?: SourceLocation }>();
  const compiled = ts.transpileModule(request.code ?? '', { fileName: 'lesson.ts', compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.None, sourceMap: true, inlineSources: true }, reportDiagnostics: true });
  const mapping = compiled.sourceMapText ? new TraceMap(compiled.sourceMapText) : undefined;
  let projectCompilation: ReturnType<typeof compileProject> | undefined;
  function dumpValue(handle: QuickJSHandle) {
    if (vm.typeof(handle) !== 'string') return vm.dump(handle);
    // getString reads a zero-terminated C string. JSON escapes NUL before that boundary.
    const encoded = vm.unwrapResult(vm.callFunction(stringifyString!, vm.undefined, handle));
    try { return JSON.parse(vm.getString(encoded)); }
    finally { encoded.dispose(); }
  }
  function source(stack: unknown): SourceLocation | undefined {
    if (typeof stack !== 'string') return;
    if (projectCompilation) return projectCompilation.source(stack);
    if (!mapping) return;
    const match = /\(lesson\.js:(\d+):(\d+)\)/.exec(stack);
    if (!match) return;
    const line = Number(match[1]) - 1;
    if (line < 1) return;
    const position = originalPositionFor(mapping, { line, column: Number(match[2]) - 1 });
    if (position.line && position.line <= (request.code ?? '').split('\n').length) return { line: position.line, column: (position.column ?? 0) + 1 };
  }
  function validateModel(value: unknown): ModelRequest {
    if (!value || typeof value !== 'object') throw new Error('invalid_request：需要 input 字段');
    const input = value as ModelRequest;
    if (!(typeof input.input === 'string' && input.input.trim() || Array.isArray(input.input) && input.input.length)) throw new Error('invalid_request：input 不能为空');
    if (serialize(value).length > 16000) throw new Error('invalid_request：请求过大');
    if (input.max_output_tokens !== undefined && (!Number.isInteger(input.max_output_tokens) || input.max_output_tokens <= 0)) throw new Error('invalid_request：max_output_tokens 必须为正整数');
    return input;
  }
  async function model(value: unknown, location: SourceLocation | undefined, onDelta?: (text: string) => void, signal = controller.signal): Promise<ModelResponse> {
    const input = validateModel(value);
    reserve(true);
    {
      const remaining = budget.maxOutputTokens - outputTokens;
      if (remaining <= 0) limit('模型输出 Token 预算已达到上限');
      input.max_output_tokens = Math.min(input.max_output_tokens ?? 1024, remaining);
    }
    const index = requests - 1, callId = `${runId}:model:${requests}`, callStart = Date.now();
    const plan = request.simulation?.modelResponses[index];
    emit({ kind: 'model-request', label: '模型请求', callId, input, source: location });
    let generated = 0, streamedText = '';
    const delta = (text: string) => {
      if (signal.aborted) throw new Error('请求已停止');
      ensureActive();
      const count = bytes(text);
      if (outputTokens + count > budget.maxOutputTokens || generated + count > (input.max_output_tokens ?? budget.maxOutputTokens)) limit('模型输出 Token 预算已达到上限（UTF-8 字节保守估算）');
      charge(text); streamedText += text; generated += count; outputTokens += count;
      emit({ kind: 'text-delta', label: '流式片段', callId, output: text, source: location }); outputText += text; onDelta?.(text);
    };
    try {
      let response: ModelResponse;
      if (request.mode === 'real') {
        if (!options.model) throw new Error('真实模型未配置');
        response = await options.model(input, { signal, onDelta: delta });
      } else if (options.simulatedModel) {
        response = await options.simulatedModel(input, { signal, onDelta: delta });
      } else {
        const simulated = request.simulation?.modelPreset === 'sales-intro'
          ? { response: simulateIntro(input), delayMs: 30 }
          : plan;
        if (!simulated) throw new Error('模拟响应已用完；请检查循环结束条件');
        const chunks = simulated.deltas ?? [];
        for (let i = 0; i < chunks.length; i++) {
          await delay(simulated.delayMs, signal);
          if (simulated.error && simulated.failAfterChunks === i) throw new Error(simulated.error);
          delta(chunks[i]);
        }
        await delay(simulated.delayMs, signal);
        if (simulated.error) throw new Error(simulated.error);
        response = simulated.response ?? { output_text: chunks.join(''), output: [] };
      }
      if (signal.aborted) throw new Error('请求已停止');
      ensureActive();
      if (serialize(response).length > budget.outputChars) limit('模型响应大小已达到上限');
      const usage = response.usage?.output_tokens;
      const totalTokens = Number.isInteger(usage) && usage! >= 0 ? usage! : bytes(response.output.length ? serialize(response.output) : response.output_text);
      const extraTokens = Math.max(0, totalTokens - generated);
      if (outputTokens + extraTokens > budget.maxOutputTokens || generated + extraTokens > (input.max_output_tokens ?? budget.maxOutputTokens)) limit('模型输出 Token 预算已达到上限');
      outputTokens += extraTokens;
      // Only matching text is represented in both the deltas and final response.
      let repeated = 0;
      while (repeated < streamedText.length && repeated < response.output_text.length && streamedText[repeated] === response.output_text[repeated]) repeated++;
      charge(serialize(response).slice(repeated));
      emit({ kind: 'model-response', label: '模型返回', callId, output: response, durationMs: Date.now() - callStart, source: location });
      return response;
    } catch (caught) {
      const error=caught instanceof ModelError?new ModelError(modelErrorCode(caught),modelErrorTiming(caught)):caught;
      if (request.mode === 'real' && error instanceof ModelError && error.code === 'budget') limited ||= error.message;
      if (alive) emit({ kind: 'error', label: signal.aborted ? '模型请求已停止' : '模型请求失败', callId, error: request.mode === 'real' ? new ModelError(modelErrorCode(error), modelErrorTiming(error)).message : String(error instanceof Error ? error.message : error).slice(0, 500), durationMs: Date.now() - callStart, source: location });
      throw request.mode === 'real' ? new ModelError(modelErrorCode(error), modelErrorTiming(error)) : error;
    }
  }
  async function tool(value: unknown, location?: SourceLocation) {
    if (!Array.isArray(value) || typeof value[0] !== 'string') throw new Error('invalid_tool：工具名无效');
    const [name, args, suppliedCallId] = value;
    const tools = request.simulation?.tools;
    const preset = tools && Object.hasOwn(tools, name) ? tools[name] : undefined;
    if (!preset) throw new Error(`unknown_tool：本课未开放 ${name.slice(0, 80)}`);
    reserve();
    const callId = typeof suppliedCallId === 'string' ? suppliedCallId.slice(0, 120) : `${runId}:tool:${steps}`;
    const operationId = `${runId}:tool:${steps}`;
    const callStart = Date.now(); emit({ operationId, kind: 'tool-call', label: name, callId, input: args, source: location });
    try {
      await delay(preset.delayMs);
      let value: unknown;
      if (preset.kind === 'error') throw new Error(preset.error ?? 'data_unavailable');
      if (preset.kind === 'echo') value = args;
      if (preset.kind === 'constant') value = preset.value;
      if (preset.kind === 'query-sales' || preset.kind === 'sum-sales') {
        if (!args || typeof args !== 'object' || Array.isArray(args)) throw new Error('validation_error：查询条件需要对象');
        const filters = args as Record<string, unknown>;
        if (filters.month !== undefined && (typeof filters.month !== 'string' || !/^\d{4}-(0[1-9]|1[0-2])$/.test(filters.month))) throw new Error('validation_error：month 需要 YYYY-MM');
        if (Object.keys(filters).some(key => !['month','region','channel','product'].includes(key))) throw new Error('validation_error：未知筛选字段');
        const rows = (Array.isArray(request.data) ? request.data : []).filter(row => Object.entries(filters).every(([key, value]) => value === undefined || row[key] === value));
        value = preset.kind === 'query-sales' ? rows : { amountCents: rows.reduce((sum, row) => sum + Number(row.amountCents ?? 0), 0), rowIds: rows.map(row=>row.id), filters, dataset: 'course-sales-v1', unit: '分' };
      }
      ensureActive(); charge(serialize(value));
      emit({ operationId, kind: 'tool-result', label: `${name} 返回`, callId, output: value, durationMs: Date.now() - callStart, source: location }); return value;
    } catch (error) {
      emit({ operationId, kind: 'error', label: `${name} 失败`, callId, error: String(error instanceof Error ? error.message : error).slice(0,500), durationMs: Date.now() - callStart, source: location }); throw error;
    }
  }
  async function dispatch(operation: string, value: unknown, location?: SourceLocation): Promise<unknown> {
    ensureActive();
    if(operation.startsWith('task:')) {
      reserve();const action=operation.slice(5);if(!options.task||options.mcpQuery||options.analysisOnly||!['context','lock','load','save','list'].includes(action))throw new Error('task_unavailable');
      return options.task(action as import('../project-course/task-types').TaskOperation,value);
    }
    if(operation==='resources' && request.project && !options.mcpQuery && !options.analysisOnly){
      const used={timeMs:Date.now()-started,outputChars,maxOutputTokens:outputTokens,maxRequests:requests,maxSteps:steps,maxAnalysisAttempts:analysisAttempts};
      if(value!==null){
        if(!value||typeof value!=='object'||Array.isArray(value))throw new Error('invalid_resources');
        for(const [key,amount] of Object.entries(value)){
          if(!Object.hasOwn(used,key)||typeof amount!=='number'||!Number.isSafeInteger(amount)||amount<0)throw new Error('invalid_resources');
        }
        const caps=value as Partial<typeof used>;
        if(caps.timeMs!==undefined)deadline=Math.min(deadline,Date.now()+caps.timeMs);
        for(const key of ['outputChars','maxOutputTokens','maxRequests','maxSteps'] as const)if(caps[key]!==undefined)budget[key]=Math.min(budget[key],used[key]+caps[key]!);
        if(caps.maxAnalysisAttempts!==undefined)maxAnalysisAttempts=Math.min(maxAnalysisAttempts,analysisAttempts+caps.maxAnalysisAttempts);
      }
      return {used,remaining:{timeMs:Math.max(0,deadline-Date.now()),outputChars:Math.max(0,budget.outputChars-outputChars),maxOutputTokens:Math.max(0,budget.maxOutputTokens-outputTokens),maxRequests:Math.max(0,budget.maxRequests-requests),maxSteps:Math.max(0,budget.maxSteps-steps),maxAnalysisAttempts:Math.max(0,maxAnalysisAttempts-analysisAttempts)}};
    }
    if(operation==='wait' && request.project && !options.mcpQuery){
      if(typeof value!=='number'||!Number.isSafeInteger(value)||value<0||value>15000)throw new Error('invalid_wait：等待毫秒数必须是0到15000的整数');
      reserve();
      if(value>=deadline-Date.now())limit('等待将用完本次剩余时间');
      const waitStart=Date.now();
      emit({kind:'wait-start',label:'开始等待',input:{ms:value},source:location});
      try{await waitForDuration(value,controller.signal);ensureActive();emit({kind:'wait-end',label:'等待结束',output:{status:'completed'},durationMs:Date.now()-waitStart,source:location});return null;}
      catch(error){if(alive)emit({kind:'wait-end',label:'等待中断',output:{status:controller.signal.aborted?'stopped':'limited'},durationMs:Date.now()-waitStart,source:location});throw error;}
    }
    if (operation === 'analysis') {
      const envelope = value as { operationId?: string; request?: unknown } | null;
      const call = envelope?.operationId ? guestCalls.get(envelope.operationId) : undefined;
      if (!request.project || options.mcpQuery || options.analysisOnly || !call) throw new Error('analysis_scope：分析能力只在当前工具调用内有效');
      if (activeAnalysis || analysisAttempts >= maxAnalysisAttempts) limit('分析并发或尝试次数已达到上限');
      reserve();
      const id = `${runId}:analysis:${++analysisAttempts}`;
      activeAnalysis = (async () => {
        const prepared = await prepareAnalysis(envelope!.request, id);
        if (prepared.request.repairOf) {
          const original = analysisInputs.get(prepared.request.repairOf.id);
          if (!original || original.request.repairOf || original.snapshot.sourceDigest !== prepared.request.repairOf.baseDigest || original.snapshot.dataDigest !== prepared.snapshot.dataDigest || original.request.name !== prepared.request.name) throw new Error('analysis_repair_scope：必须使用本次原片段、原数据和完整回归样例');
        }
        ensureActive(); charge(serialize(prepared.snapshot));
        const childMemory = Math.min(8 * 1024 * 1024, Math.floor(budget.memoryBytes / 2));
        const childOutput = Math.min(8000, budget.outputChars - outputChars);
        if (childOutput < 256 || childMemory < 1024 * 1024) limit('父运行没有足够额度启动分析');
        runtime.setMemoryLimit(budget.memoryBytes - childMemory);
        try {
          // A fresh allocation proves the parent fits its reduced limit before the child exists.
          const probe = vm.evalCode('({})', 'analysis-reservation.js');
          if (probe.error) { probe.error.dispose(); limit('父运行内存不足以预留分析额度'); }
          probe.value.dispose();
          analysisInputs.set(id, prepared);
          emit({ kind: 'analysis-start', label: '开始受限分析', operationId: id, callId: call.callId, output: prepared.snapshot, source: location });
          ensureActive();
          const childTime = Math.min(1000, deadline - Date.now());
          if (childTime <= 0) limit('父运行时间已用完，不能启动分析');
          const child = await executeSandbox({ project: prepared.project, data: prepared.request.data, runId: id, budget: { timeMs: childTime, outputChars: childOutput, memoryBytes: childMemory } }, { analysisOnly: true, analysisCases: prepared.request.regressions, signal: controller.signal, onEvent: event => {
            if (event.kind === 'log' && alive && !controller.signal.aborted) { charge(String(event.output)); emit({ kind: 'analysis-log', label: '分析日志', operationId: id, callId: call.callId, output: { text: event.output, source: event.source }, source: location }); }
          } });
          const result = await analysisResult(prepared.snapshot, prepared.request.name, child);
          ensureActive(); charge(serialize(result));
          emit({ kind: 'analysis-result', label: '分析执行结果', operationId: id, callId: call.callId, output: result, source: location });
          if (child.status === 'limited') limit('分析资源上限已达到，父运行不能重新领取额度');
          return result;
        } finally { if (alive) runtime.setMemoryLimit(budget.memoryBytes); }
      })();
      try { return await activeAnalysis; } finally { activeAnalysis = undefined; }
    }
    if(operation.startsWith('preference:')) {
      reserve();const action=operation.slice(11);
      if(!options.preference || !['context','load','save'].includes(action))throw new Error('memory_unavailable');
      return options.preference(action as import('../project-course/preference-store').PreferenceOperation,value);
    }
    if (operation.startsWith('report:')) {
      reserve();
      const action = operation.slice(7);
      if (!options.report || !['context','load','save','deliver'].includes(action)) throw new Error('report_unavailable');
      return options.report(action as import('../project-course/report-store').ReportOperation, value);
    }
    if (operation === 'session-load' || operation === 'session-save') {
      if (!request.conversation) throw new Error('session_error：本次未选择会话');
      reserve();
      if (operation === 'session-load') return request.conversation.state;
      savedConversation = readConversationSnapshot({ ...request.conversation, state: value });
      return null;
    }
    if (operation === 'mcp' && request.project && options.mcp !== null) {
      reserve();
      if (!options.mcp) ownedMcp ??= createMemoryMcp({ project: request.project, hasData: Object.hasOwn(request, 'input') && Object.hasOwn(request, 'data'), data: request.data, scenario: mcpScenario(request.scenario, request.mode) }, executeSandbox);
      const handler = options.mcp ?? (await ownedMcp!).request;
      const result = await handler(value, { signal: controller.signal, timeMs: Math.max(1, deadline - Date.now()), onMessage: message => { if (alive && !controller.signal.aborted) emit({ kind: 'mcp-message', label: `MCP ${message.direction === 'sent' ? '发送' : '收到'}`, output: message, source: location }); } });
      ensureActive(); emit({ kind: 'mcp-state', label: 'MCP 操作完成', input: value, output: result, source: location }); return result;
    }
    if (operation === 'model') return model(value, location);
    if (operation === 'tool') return tool(value, location);
    if(operation==='tool-reuse' && request.project && !options.mcpQuery){
      if(!Array.isArray(value)||typeof value[0]!=='string'||typeof value[1]!=='string'||value[1].length>120)throw new Error('invalid_reuse：结果凭据无效');
      const original=completedTools.get(value[0]);if(!original)throw new Error('invalid_reuse：没有已完成的成功结果');
      reserve();charge(serialize(original.value));
      emit({kind:'tool-reuse',label:'复用 '+original.name,operationId:runId+':reuse:'+steps,callId:value[1],output:{sourceOperationId:value[0],value:original.value},source:location});
      return original.value;
    }
    if (operation === 'guest-tool-start') {
      if (!Array.isArray(value) || typeof value[0] !== 'string' || !/^[a-z][a-z0-9_]{0,63}$/.test(value[0])) throw new Error('invalid_tool：工具名无效');
      reserve();
      const [name, args, suppliedCallId] = value;
      const operationId = `${runId}:tool:${steps}`;
      const callId = typeof suppliedCallId === 'string' ? suppliedCallId.slice(0, 120) : operationId;
      guestCalls.set(operationId, { name, callId, started: Date.now(), source: location });
      emit({ kind: 'tool-call', label: name, operationId, callId, input: args, source: location });
      return operationId;
    }
    if (operation === 'guest-tool-end') {
      if (!Array.isArray(value)) throw new Error('invalid_tool：无效工具结果');
      const [operationId, success, result] = value;
      const call = guestCalls.get(operationId);
      if (!call) throw new Error('invalid_tool：没有匹配的工具调用');
      guestCalls.delete(operationId);
      charge(serialize(result));
      if(success)completedTools.set(operationId,{name:call.name,value:result});
      emit({ kind: success ? 'tool-result' : 'error', label: `${call.name} ${success ? '返回' : '失败'}`, operationId, callId: call.callId, ...(success ? { output: result } : { error: String(result).slice(0, 500) }), durationMs: Date.now() - call.started, source: call.source });
      return null;
    }
    if (operation === 'stream-open') {
      const id = `${runId}:stream:${streams.size + 1}`;
      const stream: { queue: string[]; done: boolean; response?: ModelResponse; error?: Error; closed: boolean; controller: AbortController } = { queue: [], done: false, closed: false, controller: new AbortController() };
      const abortStream = () => stream.controller.abort();
      controller.signal.addEventListener('abort', abortStream, {once:true});
      streams.set(id, stream);
      void model({ ...validateModel(value), stream: true }, location, text => { if (stream.closed) throw new Error('流已主动关闭'); if(stream.queue.length >= 128) limit('未消费的流式片段已达到上限'); stream.queue.push(text); },stream.controller.signal).then(response=>{stream.response=response;stream.done=true;},error=>{stream.error=error instanceof Error ? error : new Error('流失败');stream.done=true;}).finally(()=>controller.signal.removeEventListener('abort',abortStream));
      return id;
    }
    const stream = streams.get(String(value));
    if (!stream) throw new Error('无效流标识');
    if (operation === 'stream-close') { stream.closed = true; stream.controller.abort(); stream.queue.length = 0; return null; }
    if (operation === 'stream-next') {
      while (!stream.queue.length && !stream.done) await delay(5);
      if (stream.queue.length) return { done: false, value: stream.queue.shift() };
      if (stream.error) throw stream.error;
      return { done: true, response: stream.response };
    }
    throw new Error('本课未开放此能力');
  }
  try {
    stringifyString = vm.unwrapResult(vm.evalCode('JSON.stringify', 'string-boundary.js'));
    if (request.project) {
      projectCompilation = compileProject(request.project, { presetZod: !options.analysisOnly });
      runtime.setModuleLoader(projectCompilation.load, projectCompilation.resolve);
    }
    const syntaxError = compiled.diagnostics?.find(d => d.category === ts.DiagnosticCategory.Error && d.code !== 1108);
    if (syntaxError) throw new Error(ts.flattenDiagnosticMessageText(syntaxError.messageText, '\n'));
    const log = vm.newFunction('log', (stack, ...args) => {
      ensureActive(); const text = args.map(arg => { const value = dumpValue(arg); return typeof value === 'string' ? value : serialize(value); }).join(' ');
      charge(text); if (logs.length >= 200) limit('日志条数已达到上限');
      emit({ kind: 'log', label: '控制台输出', output: text, source: source(vm.getString(stack)) }); logs.push(text);
    });
    vm.setProp(vm.global, '__writeLog', log); log.dispose();
    vm.unwrapResult(vm.evalCode(`(() => { const write = globalThis.__writeLog, ErrorClass = Error; delete globalThis.__writeLog; const log = (...args) => write(new ErrorClass().stack, ...args); globalThis.console = { log, error: log }; })()`, 'console.js')).dispose();
    if (!options.analysisOnly) {
    const bridge = vm.newFunction('__courseDispatch', (op, payload, stack) => {
      ensureActive();
      if (pending.size >= 8) limit('同时等待的操作已达到上限');
      const operation = vm.getString(op), text = vm.getString(payload);
      if (text.length > 16000) throw new Error('请求参数超过 16 KB');
      const stackText = vm.getString(stack), value = JSON.parse(text), location = source(stackText);
      if (location && projectCompilation) callStacks.set(location, projectCompilation.frames(stackText));
      const deferred = vm.newPromise(); pending.add(deferred);
      void dispatch(operation,value,location).then(value => {
        if (!alive || controller.signal.aborted || limited) return;
        const handle = vm.unwrapResult(vm.evalCode(`(${serialize(value)})`, 'host-result.js'));
        deferred.resolve(handle); handle.dispose();
      }, error => {
        if (!alive) return;
        const safeError=error instanceof McpBoundaryError?new McpBoundaryError(isMcpErrorCode(error.code)?error.code:'mcp_connection'):error;
        const handle = vm.newError(String(safeError instanceof Error ? safeError.message : safeError).slice(0,500));
        if(safeError instanceof McpBoundaryError){const field=vm.newString(safeError.code);vm.setProp(handle,'code',field);field.dispose();}
        if(error instanceof ModelError){
          for(const [key,value] of Object.entries({code:error.code,...modelErrorTiming(error)})){
            if(value===undefined)continue;
            const field=typeof value==='number'?vm.newNumber(value):vm.newString(value);
            vm.setProp(handle,key,field);field.dispose();
          }
        }
        deferred.reject(handle); handle.dispose();
      }).catch(()=>{ if(alive) limited ||= '桥接结果超过执行内存预算'; }).finally(()=>{pending.delete(deferred);deferred.dispose();wakeJobs?.();});
      return deferred.handle;
    });
    vm.setProp(vm.global,'__courseDispatch',bridge); bridge.dispose();
    vm.unwrapResult(vm.evalCode(zodSource, 'zod-preset.js')).dispose();
    vm.unwrapResult(vm.evalCode(`(() => {
      const dispatch = globalThis.__courseDispatch;
      delete globalThis.__courseDispatch;
      const ErrorClass = Error, stringify = JSON.stringify;
      const invoke = (op, value) => dispatch(op, stringify(value), new ErrorClass().stack);
      const registry = Object.create(null);
      const executeTool = async (name, args, callId, receipt = false) => {
          const handler = registry[name];
          if (!handler) { if(receipt)throw new ErrorClass('invalid_tool：结果凭据需要当前已注册工具'); return invoke('tool', [name,args,callId]); }
          const operationId = await invoke('guest-tool-start', [name,args,callId]);
          let value;
          try { value = await handler(args, { callId, operationId, ${request.project && !options.mcpQuery ? `analyze: request => invoke('analysis', { operationId, request }),` : ''} }); }
          catch (error) {
            await invoke('guest-tool-end', [operationId,false,String(error && error.message || error)]);
            throw error;
          }
          await invoke('guest-tool-end', [operationId,true,value]);
          return receipt ? {operationId,value} : value;
        };

      globalThis.${request.project ? '__projectAdapters' : 'course'} = {
        ${request.conversation ? `session: { id: ${serialize(request.conversation.id)}, load: () => invoke('session-load', null), save: state => invoke('session-save', state) },` : ''}
        z: globalThis.__courseZod,
        data: ${serialize(request.data ?? null)}, mode: ${serialize(request.mode ?? 'simulated')},
        ${request.project && options.mcp !== null && !options.mcpQuery ? `mcp: request => invoke('mcp', request),` : ''}
        ${request.project ? `hasData: ${Object.hasOwn(request, 'input') && Object.hasOwn(request, 'data')},` : ''}
        ${options.report ? `report: { context: () => invoke('report:context', null), load: id => invoke('report:load', {id}), save: (id,revision,state) => invoke('report:save', {id,revision,state}), deliver: (id,revision) => invoke('report:deliver', {id,revision}) },` : ''}
        ${options.task && !options.mcpQuery && !options.analysisOnly ? `task:{context:()=>invoke('task:context',null),lock:id=>invoke('task:lock',{id}),load:id=>invoke('task:load',{id}),save:(id,revision,state)=>invoke('task:save',{id,revision,state}),list:()=>invoke('task:list',null)},` : ''}
        ${request.project && !options.mcpQuery ? `wait: ms => invoke('wait', ms), resources: limits => invoke('resources', limits ?? null),` : ''}
        ${options.preference ? `preference:{context:()=>invoke('preference:context',null),load:()=>invoke('preference:load',null),save:(revision,state)=>invoke('preference:save',{revision,state})},` : ''}
        registerTool(name, handler) {
          if (typeof name !== 'string' || !/^[a-z][a-z0-9_]{0,63}$/.test(name) || ['constructor','prototype','__proto__'].includes(name) || typeof handler !== 'function') throw new ErrorClass('invalid_tool：注册需要合法名称与函数');
          if (registry[name]) throw new ErrorClass('duplicate_tool：工具已注册');
          if (Object.keys(registry).length >= 32) throw new ErrorClass('工具注册数已达到上限');
          registry[name] = handler;
        },
        tool: (name,args,callId) => executeTool(name,args,callId)
        ${request.project && !options.mcpQuery ? `,toolReceipt: (name,args,callId) => executeTool(name,args,callId,true), reuseToolResult: (operationId,callId) => invoke('tool-reuse',[operationId,callId])` : ''}
        ${request.simulation || options.model || options.simulatedModel ? `,model: request => invoke('model', request), stream: async function*(request) { const id = await invoke('stream-open',request); try { for (;;) { const chunk = await invoke('stream-next', id); if(chunk.done) return chunk.response; yield chunk.value; } } finally { try { await invoke('stream-close',id); } catch {} } }` : ''}
      };
      ${request.project ? 'globalThis.__projectZod = globalThis.__courseZod;' : ''}
      delete globalThis.__courseZod;
    })()`, 'bootstrap.js')).dispose();
    } else {
      analysisInvoke = vm.unwrapResult(vm.evalCode(`(() => {
        const stringify = JSON.stringify, keys = Object.keys, freeze = Object.freeze, ErrorClass = Error;
        const data = ${serialize(request.data)}, regressions = ${serialize(options.analysisCases ?? null)};
        function lock(value) { if (value && typeof value === 'object') { for (const key of keys(value)) lock(value[key]); freeze(value); } }
        lock(data); lock(regressions);
        return async run => {
          const current = await run(data);
          let value = current;
          if (regressions) {
            const outputs = [];
            for (const sample of regressions) outputs.push(await run(sample));
            value = { current, regressions: outputs };
          }
          const text = stringify(value);
          if (typeof text !== 'string') throw new ErrorClass('analysis_json_required');
          if (text.length > ${budget.outputChars}) throw new ErrorClass('analysis_output_limit');
          return text;
        };
      })()`, 'analysis-boundary.js'));
    }
    async function yieldToHost() {
      const scheduler = (globalThis as typeof globalThis & {scheduler?: {yield(): Promise<void>}}).scheduler;
      if (scheduler?.yield) { await scheduler.yield(); return; }
      await new Promise<void>(resolve => {
        yieldChannel ??= new MessageChannel();
        yieldChannel.port1.onmessage = () => resolve();
        yieldChannel.port2.postMessage(null);
      });
    }
    // Timer polling can consume real cooldowns while the guest is idle.
    async function waitForHostResult() {
      if (runtime.hasPendingJob() || controller.signal.aborted || Date.now() >= deadline) return;
      await new Promise<void>(resolve => {
        const done = () => {
          clearTimeout(timer); controller.signal.removeEventListener('abort', done);
          if (wakeJobs === done) wakeJobs = undefined;
          resolve();
        };
        const timer = setTimeout(done, Math.max(1, deadline - Date.now()));
        wakeJobs = done;
        controller.signal.addEventListener('abort', done, {once: true});
        if (runtime.hasPendingJob() || controller.signal.aborted) done();
      });
    }
    async function settle(promise: QuickJSHandle): Promise<QuickJSHandle> {
      for (;;) {
        ensureActive();
        if (runtime.hasPendingJob()) {
          const jobs = runtime.executePendingJobs(32);
          if (jobs.error) {
            try { const error = dumpValue(jobs.error); failureSource = source(error?.stack); throw new Error(typeof error?.message === 'string' ? error.message : serialize(error)); }
            finally { jobs.error.dispose(); }
          }
        }
        const state = vm.getPromiseState(promise);
        if (state.type === 'rejected') {
          try { const error = dumpValue(state.error); failureSource = source(error?.stack); throw new Error(typeof error?.message === 'string' ? error.message : serialize(error)); }
          finally { state.error.dispose(); }
        }
        if (state.type === 'fulfilled') return state.notAPromise ? state.value.dup() : state.value;
        await waitForHostResult();
        await yieldToHost();
      }
    }
    if (request.project) {
      // Settle module loading separately so a failed run cannot retain its import promise.
      const loadedModule = vm.evalCode(options.mcpQuery ? mcpQueryEntry : `import { ${options.analysisOnly ? 'analyze as run' : 'run'} } from ${serialize('./' + request.project.entry)}; globalThis.__projectRun = run;`, 'project-runner.js', { type: 'module' });
      if (loadedModule.error) {
        try { const error = dumpValue(loadedModule.error); failureSource = source(error?.stack); throw new Error(typeof error?.message === 'string' ? error.message : serialize(error)); }
        finally { loadedModule.error.dispose(); }
      }
      try { (await settle(loadedModule.value)).dispose(); } finally { loadedModule.value.dispose(); }
    }
    const analysisRun = analysisInvoke ? vm.getProp(vm.global, '__projectRun') : undefined;
    if (analysisRun) vm.unwrapResult(vm.evalCode('delete globalThis.__projectRun')).dispose();
    let promise: QuickJSHandle;
    try { promise = analysisInvoke && analysisRun ? vm.unwrapResult(vm.callFunction(analysisInvoke, vm.undefined, analysisRun)) : vm.unwrapResult(vm.evalCode(request.project
      ? `(async () => { const run = globalThis.__projectRun; delete globalThis.__projectRun; const adapters = globalThis.__projectAdapters; delete globalThis.__projectAdapters; return run(${serialize(Object.hasOwn(request, 'input') ? request.input : request.data ?? null)}, adapters); })()`
      : `(async () => {\n${compiled.outputText}\n})()`, request.project ? 'project-runner.js' : 'lesson.js')); } finally { analysisRun?.dispose(); }
    try {
      const result = await settle(promise);
      try { const dumped = dumpValue(result); const value = options.analysisOnly ? JSON.parse(dumped) : dumped; charge(serialize(value)); ensureActive(); emit({ kind: 'final', label: '最终返回', output: value }); return finish({ status: 'completed', value, ...(savedConversation ? { conversation: savedConversation } : {}) }); }
      finally { result.dispose(); }
    } finally { promise.dispose(); }
  } catch (error) {
    if (error instanceof ProjectCompileError) failureSource = error.source;
    const message = String(error instanceof Error ? error.message : error);
    if (!limited && (Date.now() >= deadline || message.length > budget.outputChars || /out of memory|stack overflow|analysis_output_limit/i.test(message))) limited = '执行时间、内存或输出预算已达到上限';
    const reason = (limited || (controller.signal.aborted ? '已主动停止' : message)).slice(0,budget.outputChars);
    failureSource ??= events.findLast(event=>event.kind==='error' && event.source)?.source;
    emit({kind:'error',label:'执行结束',error:reason,source:failureSource});
    return finish({status:controller.signal.aborted?'stopped':limited?'limited':'failed',error:reason,errorKind:'execution',source:failureSource,...(options.analysisOnly ? {failure:{kind:controller.signal.aborted?'cancel' as const:limited?'resource' as const:error instanceof ProjectCompileError?'compile' as const:'runtime' as const,code:controller.signal.aborted?'analysis_cancelled':limited?'analysis_resource':error instanceof ProjectCompileError?'analysis_compile':'analysis_runtime',message:reason,source:failureSource}} : {})});
  } finally {
    yieldChannel?.port1.close(); yieldChannel?.port2.close();
    alive=false; controller.abort(); options.signal?.removeEventListener('abort',abort);
    if (activeAnalysis) { try { await activeAnalysis; } catch {} }
    analysisInvoke?.dispose();
    stringifyString?.dispose();
    for(const deferred of pending) deferred.dispose();
    pending.clear(); streams.clear(); vm.dispose(); runtime.dispose();
    await options.task?.close?.();
    if (ownedMcp) { try { await (await ownedMcp).close(); } catch {} }
  }
}
