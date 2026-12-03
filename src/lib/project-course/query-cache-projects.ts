import type {ProjectSource} from '../execution/types';
import {retryTaskProject as base} from './retry-projects';

const contract=`export interface ReadSource {
  version: string;
  scope: { id: string; version: string; months: string[] | null; regions: string[] | null; channels: string[] | null };
  data: unknown;
  delayMs: number;
}
export interface ReadReceipt { operationId: string; value: unknown }
export interface QueryCacheContext { get(): ReadSource; set(source:ReadSource):void; cancelQueued?():void }
`;
const read=`import type { Adapters } from './contracts';
import type { ReadSource } from './query-cache-contract';
import { querySales } from './sales-query';
import { querySchema, queryFactSchema, type Query } from './sales-query-contract';

export function initialReadSource(data: unknown): ReadSource {
  return { version: '1', scope: { id: 'course-reader', version: '1', months: null, regions: null, channels: null }, data, delayMs: 80 };
}
export function authorizeRead(source: ReadSource, query: Query) {
  const { scope } = source;
  if (scope.months && !scope.months.includes(query.month) || scope.regions && (!query.region || !scope.regions.includes(query.region)) || scope.channels && (!query.channel || !scope.channels.includes(query.channel))) throw new Error('query_permission');
}
export function readDataKey(value:unknown):string {
  if(value===null||typeof value!=='object')return JSON.stringify(value)??'null';
  if(Array.isArray(value))return '['+value.map(readDataKey).join(',')+']';
  return '{'+Object.keys(value).sort().map(key=>JSON.stringify(key)+':'+readDataKey((value as Record<string,unknown>)[key])).join(',')+'}';
}
export function registerQueryRead(adapters: Adapters, snapshot:unknown, read?: (query:Query,callId:string)=>Promise<unknown>) {
  adapters.registerTool('query_sales_read', async (input: { query: Query; source: ReadSource },context) => {
    const query = querySchema.parse(input.query);
    authorizeRead(input.source, query);
    if(readDataKey(input.source.data)!==readDataKey(snapshot))throw new Error('cache_source_changed');
    // The real wait makes concurrency observable; the selected reader still executes.
    await adapters.wait(input.source.delayMs);
    return queryFactSchema.parse(read ? await read(query,context.callId) : querySales(snapshot, query));
  });
}
`;
const pass=`import type { Adapters } from './contracts';
import type { ReadSource } from './query-cache-contract';
import { querySchema } from './sales-query-contract';
import { authorizeRead } from './query-read';

export function createQueryCache(adapters: Adapters) {
  return async (input: unknown, source: ReadSource, callId: string) => {
    const query = querySchema.parse(input);
    authorizeRead(source, query);
    const receipt = await adapters.toolReceipt('query_sales_read', { query, source }, callId);
    return receipt.value;
  };
}
`;
const lab=String.raw`import type { Adapters } from './contracts';
import type { ReadSource } from './query-cache-contract';
import { dispatch } from './tools';
import { z } from 'zod';
import { querySchema, type Receipt } from './sales-query-contract';

// Provided observation driver. It calls the same registered query used by runAgent.
export async function runCacheLab(text: string, adapters: Adapters, current: { get(): ReadSource; set(source: ReadSource): void; cancelQueued?(): void }) {
  const choices = z.array(z.string().min(1)).max(16).nullable();
  const scopePatch = z.object({ id: z.string().min(1).optional(), version: z.string().min(1).optional(), months: choices.optional(), regions: choices.optional(), channels: choices.optional() }).strict();
  const patch = z.object({ version: z.string().min(1).optional(), scope: scopePatch.optional(), data: z.unknown().optional() }).strict();
  const parallel = z.object({ parallel: z.array(querySchema).min(1).max(6), cancelAfterMs: z.number().int().min(0).max(1500).optional() }).strict();
  const step = z.union([parallel, z.object({ query: querySchema }).strict(), z.object({ waitMs: z.number().int().min(0).max(1500) }).strict(), z.object({ source: patch }).strict()]);
  const plan = z.union([parallel, z.object({ queries: z.array(querySchema).min(1).max(6) }).strict(), z.object({ steps: z.array(step).min(1).max(12) }).strict()]).parse(JSON.parse(text));
  const steps = 'queries' in plan ? plan.queries.map(query => ({ query })) : 'parallel' in plan ? [plan] : plan.steps;
  const observations: { version: string; scope: string; data: string; receipt: Receipt }[] = [];
  for (const [index, action] of steps.entries()) {
    if ('waitMs' in action) { await adapters.wait(action.waitMs); continue; }
    if ('source' in action) { const before = current.get(); current.set({ ...before, ...action.source, scope: { ...before.scope, ...action.source.scope } }); continue; }
    const run = async (query: z.infer<typeof querySchema>, callId: string) => {
      const source = current.get();
      const receipt = await dispatch({ type: 'function_call', call_id: callId, name: 'query_sales', arguments: JSON.stringify(query) }, adapters);
      return { version: source.version, scope: JSON.stringify(source.scope), data: JSON.stringify(source.data), receipt };
    };
    if ('parallel' in action) {
      const jobs = action.parallel.map((query, part) => run(query, 'lab_' + index + '_' + part));
      if (action.cancelAfterMs !== undefined) { await adapters.wait(action.cancelAfterMs); current.cancelQueued?.(); }
      observations.push(...await Promise.all(jobs));
    }
    else observations.push(await run(action.query, 'lab_' + index));
  }
  const source = current.get();
  const valid = observations.filter(item => item.version === source.version && item.scope === JSON.stringify(source.scope) && item.data === JSON.stringify(source.data));
  return { answer: '已运行观察脚本；facts 只列当前来源与授权的事实，旧结果保留在 observations。', facts: valid.flatMap(item => item.receipt.result.ok ? [item.receipt.result.fact] : []), errors: observations.filter(item => !item.receipt.result.ok).map(item => item.receipt), receipts: observations.map(item => item.receipt), observations: observations.map(({version,scope,receipt}) => ({version,scope,receipt})) };
}
`;

const contracts="import type {AnalysisContext} from './analysis-contract';\n"+base.files['src/contracts.ts'].replace('export interface Adapters extends ResourceAdapter {',`export interface Adapters extends ResourceAdapter {
  toolReceipt(name: string, args: unknown, callId: string): Promise<{ operationId: string; value: unknown }>;
  reuseToolResult(operationId: string, callId: string): Promise<unknown>;`).replace('handler: (args: T) => unknown','handler: (args: T, context: AnalysisContext & {operationId:string}) => unknown');
const tools=base.files['src/tools.ts'].replace('queryExecutor?: (args: unknown) => Promise<unknown>','queryExecutor?: (args: unknown,callId:string) => Promise<unknown>').replace('async args => {','async (args,context) => {').replace('queryExecutor(querySchema.parse(args))','queryExecutor(querySchema.parse(args),context.callId??context.operationId)');
const queries="import {createQueryCache} from './query-cache';\nimport {initialReadSource,registerQueryRead} from './query-read';\nimport type {QueryCacheContext} from './query-cache-contract';\nimport {salesFixture} from './sales-data';\n"+base.files['src/queries.ts']
 .replace('tools: unknown[]) => Promise<T>', 'tools: unknown[], cache:QueryCacheContext) => Promise<T>')
 .replace('  registerAnalysis(adapters);',`  let source=initialReadSource(adapters.hasData?adapters.data:salesFixture);
  const query=createQueryCache(adapters);
  const cache:QueryCacheContext={get:()=>source,set:next=>{source=next;}};
  registerQueryRead(adapters,source.data,queryTransport==='local'?undefined:args=>queryMcp(adapters,args));
  registerAnalysis(adapters);`)
 .replace('registerSales(adapters);','registerSales(adapters,(args,callId)=>query(args,source,callId));')
 .replace('registerSales(adapters, args => queryMcp(adapters, args));','registerSales(adapters,(args,callId)=>query(args,source,callId));')
 .replaceAll('analysisTool, repairTool]);','analysisTool, repairTool],cache);');
const main="import {withQueries} from './queries';\nimport {runCacheLab} from './cache-lab';\n"+base.files['src/main.ts'].replace('export async function run(input: unknown, adapters: Adapters) {',`export async function run(input: unknown, adapters: Adapters) {
  if(typeof input==='string'&&input.startsWith('实验 ')){const text=input.slice(3);return withQueries(adapters,(active,_tools,cache)=>runCacheLab(text,active,cache));}`);
const cached = pass.replace("import type { ReadSource }", "import type { ReadSource, ReadReceipt }")
 .replace("export function createQueryCache(adapters: Adapters) {", "export function createQueryCache(adapters: Adapters) {\n  const completed = new Map<string, ReadReceipt>();")
 .replace("    const receipt = await adapters.toolReceipt", "    const dataset = (source.data as { dataset: string }).dataset;\n    const sorted = (values: string[] | null) => values ? [...values].sort() : null;\n    const key = JSON.stringify([query.month, query.region ?? null, query.channel ?? null, dataset, source.version, source.scope.id, source.scope.version, sorted(source.scope.months), sorted(source.scope.regions), sorted(source.scope.channels)]);\n    const hit = completed.get(key);\n    if (hit) return adapters.reuseToolResult(hit.operationId, callId);\n    const receipt = await adapters.toolReceipt")
 .replace("    return receipt.value;", "    completed.set(key, receipt);\n    return receipt.value;");
export const queryCacheProvided:ProjectSource={...base,version:'query-cache-provided-v2',files:{...base.files,'src/contracts.ts':contracts,'src/query-cache-contract.ts':contract,'src/query-read.ts':read,'src/query-cache.ts':pass,'src/cache-lab.ts':lab}};
export const queryCacheProject:ProjectSource={...queryCacheProvided,version:'query-cache-v2',files:{...queryCacheProvided.files,'src/tools.ts':tools,'src/main.ts':main,'src/queries.ts':queries,'src/mcp-errors.ts':base.files['src/mcp-errors.ts'].replace("'invalid_result'","'query_permission','cache_version_conflict','cache_source_changed','query_cancelled','invalid_result'"),'src/query-cache.ts':cached}};
const ttl = cached.replace('new Map<string, ReadReceipt>()','new Map<string, ReadReceipt & { expires: number }>()')
 .replace('    if (hit) return adapters.reuseToolResult(hit.operationId, callId);','    if (hit && hit.expires > Date.now()) return adapters.reuseToolResult(hit.operationId, callId);\n    if (hit) completed.delete(key);')
 .replace('    completed.set(key, receipt);','    completed.set(key, { ...receipt, expires: Date.now() + 1000 });');
export const queryTtlProject:ProjectSource={...queryCacheProject,version:'query-ttl-v2',files:{...queryCacheProject.files,'src/query-cache.ts':ttl}};
const versioned = ttl.replace('export function createQueryCache', `function canonical(value: unknown): string {
  if (value === null || typeof value !== 'object') return JSON.stringify(value) ?? 'null';
  if (Array.isArray(value)) return '[' + value.map(canonical).join(',') + ']';
  return '{' + Object.keys(value).sort().map(key => JSON.stringify(key) + ':' + canonical((value as Record<string, unknown>)[key])).join(',') + '}';
}

export function createQueryCache`)
 .replace('  const completed =', '  const versions = new Map<string, string>();\n  const completed =')
 .replace('    const sorted =', `    const versionKey = JSON.stringify([dataset, source.version]);
    const snapshot = canonical({ dataset, rows: (source.data as { rows: unknown }).rows });
    if (versions.has(versionKey) && versions.get(versionKey) !== snapshot) throw new Error('cache_version_conflict');
    versions.set(versionKey, snapshot);
    const sorted =`);
export const queryVersionProject:ProjectSource={...queryTtlProject,version:'query-version-v2',files:{...queryTtlProject.files,'src/query-cache.ts':versioned}};
const pool = `export function createQueryPool(limit: number) {
  if (!Number.isSafeInteger(limit) || limit < 1 || limit > 4) throw new Error('query_concurrency');
  let active = 0;
  const queue: (() => void)[] = [];
  function pump() {
    while (active < limit && queue.length) { active++; queue.shift()!(); }
  }
  return {
    run<T>(work: () => Promise<T>): Promise<T> {
      return new Promise((resolve, reject) => {
        queue.push(() => { void Promise.resolve().then(work).then(resolve, reject).finally(() => { active--; pump(); }); });
        pump();
      });
    },
  };
}
`;
const pooled = "import { createQueryPool } from './query-pool';\n" + versioned
 .replace('  const completed =', '  const pool = createQueryPool(2);\n  const completed =')
 .replace("await adapters.toolReceipt('query_sales_read', { query, source }, callId)", "await pool.run(() => adapters.toolReceipt('query_sales_read', { query, source }, callId))");
const parallelAgent = base.files['src/agent.ts'].replace(`    for (const call of decision.calls) {
      reserve('toolCalls');
      const receipt = await dispatch(call, adapters);
      receipts.push(receipt);
      history.push({ type: 'function_call_output', call_id: receipt.callId, output: JSON.stringify(receipt.result) });
    }`, `    const batch: Receipt[] = [];
    if (decision.calls.every(call => call.name === 'query_sales')) {
      for (const call of decision.calls) reserve('toolCalls');
      batch.push(...await Promise.all(decision.calls.map(call => dispatch(call, adapters))));
    } else {
      for (const call of decision.calls) { reserve('toolCalls'); batch.push(await dispatch(call, adapters)); }
    }
    for (const receipt of batch) {
      receipts.push(receipt);
      history.push({ type: 'function_call_output', call_id: receipt.callId, output: JSON.stringify(receipt.result) });
    }`);
export const queryPoolStarter:ProjectSource={...queryVersionProject,version:'query-pool-start-v2',files:{...queryVersionProject.files,'src/query-pool.ts':"export function createQueryPool(limit: number) {\n  if (limit < 1) throw new Error('query_concurrency');\n  return { run<T>(work: () => Promise<T>): Promise<T> { return work(); } };\n}\n"}};
export const queryPoolProject:ProjectSource={...queryPoolStarter,version:'query-pool-v2',files:{...queryPoolStarter.files,'src/query-cache.ts':pooled,'src/query-pool.ts':pool,'src/agent.ts':parallelAgent}};
const singleflight = pooled.replace('  const completed =', '  const pending = new Map<string, Promise<ReadReceipt>>();\n  const completed =')
 .replace("    const receipt = await pool.run(() => adapters.toolReceipt('query_sales_read', { query, source }, callId));\n    completed.set(key, { ...receipt, expires: Date.now() + 1000 });\n    return receipt.value;", `    const running = pending.get(key);
    if (running) { const receipt = await running; return adapters.reuseToolResult(receipt.operationId, callId); }
    const loading = pool.run(() => adapters.toolReceipt('query_sales_read', { query, source }, callId));
    pending.set(key, loading);
    try {
      const receipt = await loading;
      completed.set(key, { ...receipt, expires: Date.now() + 1000 });
      return receipt.value;
    } finally { pending.delete(key); }`);
const singleflightInitial = pooled.replace('  const completed =', '  const pending = new Map<string, Promise<ReadReceipt>>();\n  const completed =')
 .replace("    const receipt = await pool.run(() => adapters.toolReceipt('query_sales_read', { query, source }, callId));\n    completed.set(key, { ...receipt, expires: Date.now() + 1000 });\n    return receipt.value;", `    const running = pending.get(key);
    if (running) { const receipt = await running; return adapters.reuseToolResult(receipt.operationId, callId); }
    const loading = pool.run(() => adapters.toolReceipt('query_sales_read', { query, source }, callId));
    pending.set(key, loading);
    const receipt = await loading;
    pending.delete(key);
    completed.set(key, { ...receipt, expires: Date.now() + 1000 });
    return receipt.value;`);
export const querySingleflightInitialProject:ProjectSource={...queryPoolProject,version:'query-singleflight-v2-initial',files:{...queryPoolProject.files,'src/query-cache.ts':singleflightInitial}};
export const querySingleflightProject:ProjectSource={...queryPoolProject,version:'query-singleflight-v2',files:{...queryPoolProject.files,'src/query-cache.ts':singleflight}};
const cancellablePool = pool.replace('const queue: (() => void)[] = [];','const queue: { start(): void; reject(error: Error): void }[] = [];')
 .replace('queue.shift()!();','queue.shift()!.start();')
 .replace('queue.push(() => { void Promise.resolve().then(work).then(resolve, reject).finally(() => { active--; pump(); }); });','queue.push({ start: () => { void Promise.resolve().then(work).then(resolve, reject).finally(() => { active--; pump(); }); }, reject });')
 .replace('  return {','  return {\n    cancelQueued() { for (const job of queue.splice(0)) job.reject(new Error(\'query_cancelled\')); },');
const cancellableCache = singleflight.replace('  return async (input:', '  const query = async (input:')
 .replace('  };\n}\n','  };\n  return Object.assign(query, { cancelQueued: () => pool.cancelQueued() });\n}\n');
export const queryCancelProject:ProjectSource={...querySingleflightProject,version:'query-cancel-v2',files:{...querySingleflightProject.files,
 'src/query-pool.ts':cancellablePool,'src/query-cache.ts':cancellableCache,
 'src/queries.ts':queries.replace('set:next=>{source=next;}','set:next=>{source=next;},cancelQueued:()=>query.cancelQueued()'),
 'src/tools.ts':tools.replace("'query_permission', 'cache_version_conflict'", "'query_permission', 'cache_version_conflict', 'query_cancelled'"),
}};
export const queryCacheChallenge:ProjectSource={...queryCancelProject,version:'query-cache-challenge-v2',files:{...queryCancelProject.files,'src/query-cache.ts':queryCancelProject.files['src/query-cache.ts'].replace('query.channel ?? null, ', '')}};
