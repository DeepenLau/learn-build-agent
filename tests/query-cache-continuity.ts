import type {ProjectSource} from '../src/lib/execution/types';
import {continuedRetryProject} from './fixtures/retry-continuation';
import {queryCacheProvided,queryCacheProject,queryCancelProject} from '../src/lib/project-course/query-cache-projects';
export const queryCachePersonalBefore=continuedRetryProject();
const files={...queryCachePersonalBefore.files};
for(const [file,source] of Object.entries(queryCacheProvided.files))if(!Object.hasOwn(files,file))files[file]=source;
files['src/contracts.ts']="import type {AnalysisContext} from './analysis-contract';\n"+files['src/contracts.ts'].replace('export interface Adapters extends ResourceAdapter {',`export interface Adapters extends ResourceAdapter {
  toolReceipt(name:string,args:unknown,callId:string):Promise<{operationId:string;value:unknown}>;
  reuseToolResult(operationId:string,callId:string):Promise<unknown>;`).replace('handler: (args: T) => unknown','handler: (args: T, context: AnalysisContext & {operationId:string}) => unknown');
files['src/tools.ts']=files['src/tools.ts'].replace('queryExecutor?: (args: unknown) => Promise<unknown>','queryExecutor?: (args: unknown,callId:string) => Promise<unknown>').replace('async args => {','async (args,context) => {').replace('queryExecutor(querySchema.parse(args))','queryExecutor(querySchema.parse(args),context.callId??context.operationId)');
files['src/mcp-errors.ts']=files['src/mcp-errors.ts'].replace("'invalid_result'","'query_permission','cache_version_conflict','cache_source_changed','query_cancelled','invalid_result'");
files['src/query-cache.ts']=queryCacheProject.files['src/query-cache.ts'];
files['src/queries.ts']="import {createQueryCache} from './query-cache';\nimport {initialReadSource,registerQueryRead} from './query-read';\nimport type {QueryCacheContext} from './query-cache-contract';\nimport {salesFixture} from './sales-data';\n"+files['src/queries.ts']
 .replace('tools: unknown[]) => Promise<T>', 'tools: unknown[], cache:QueryCacheContext) => Promise<T>')
 .replace('  registerAnalysis(adapters);',`  let source=initialReadSource(adapters.hasData?adapters.data:salesFixture);
  const query=createQueryCache(adapters);
  const cache:QueryCacheContext={get:()=>source,set:next=>{source=next;}};
  registerQueryRead(adapters,source.data,queryTransport==='local'?undefined:args=>queryMcp(adapters,args));
  registerAnalysis(adapters);`)
 .replace('registerSales(adapters);','registerSales(adapters,(args,callId)=>query(args,source,callId));')
 .replace('registerSales(adapters, args => queryMcp(adapters, args));','registerSales(adapters,(args,callId)=>query(args,source,callId));')
 .replaceAll('analysisTool, repairTool]);','analysisTool, repairTool],cache);');
files['src/main.ts']="import {runCacheLab} from './cache-lab';\n"+files['src/main.ts'].replace('export async function run(input: unknown, adapters: Adapters) {',`export async function run(input: unknown, adapters: Adapters) {
  if(typeof input==='string'&&input.startsWith('实验 ')){const text=input.slice(3);return withQueries(adapters,(active,_tools,cache)=>runCacheLab(text,active,cache));}`);
export const queryCachePersonalConnected:ProjectSource={...queryCachePersonalBefore,files:{...files}};
for(const file of ['src/query-cache.ts','src/query-pool.ts'])files[file]=queryCancelProject.files[file];
files['src/queries.ts']=files['src/queries.ts'].replace('set:next=>{source=next;}','set:next=>{source=next;},cancelQueued:()=>query.cancelQueued()');
const loopStart='    for (const call of decision.calls) {',before=files['src/agent.ts'];
const loopEnd=before.indexOf('\n  }\n}',before.indexOf(loopStart));
const reference=queryCancelProject.files['src/agent.ts'];
files['src/agent.ts']=before.slice(0,before.indexOf(loopStart))+reference.slice(reference.indexOf('    const batch: Receipt[]'),reference.lastIndexOf('\n  }\n}'))+before.slice(loopEnd);
export const queryCachePersonalAfter:ProjectSource={...queryCachePersonalBefore,files};
