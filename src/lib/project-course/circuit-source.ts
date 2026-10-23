export const circuitContractSource=String.raw`import { z } from 'zod';
import { querySchema } from './sales-query-contract';
export const circuitCodes=['mcp_unavailable','mcp_connection','mcp_timeout','mcp_permission','mcp_denied','mcp_protocol','mcp_stopped','mcp_closed','mcp_capability','mcp_not_initialized','mcp_not_discovered','mcp_request','mcp_target','mcp_termination','mcp_result','mcp_query','invalid_arguments','invalid_result','query_permission','cache_version_conflict','cache_source_changed','query_cancelled','data_unavailable','circuit_open','circuit_probe_busy','circuit_budget','circuit_closed','fallback_not_equivalent','fallback_unavailable'] as const;
export const circuitCode=z.enum(circuitCodes);
export type CircuitCode=z.infer<typeof circuitCode>;
export const circuitSchema=z.object({schema:z.literal(1),phase:z.enum(['closed','open','half-open']),consecutiveFailures:z.number().int().min(0).max(8),remoteAttempts:z.number().int().min(0).max(4),probes:z.number().int().min(0).max(1),probeAfter:z.number().int().nonnegative().nullable(),firstFailure:circuitCode.nullable(),observations:z.array(z.object({callId:z.string().max(160),route:z.enum(['primary','probe','backup','blocked']),query:querySchema,ok:z.boolean(),code:circuitCode.nullable()}).strict()).max(16)}).strict();
export type CircuitState=z.infer<typeof circuitSchema>;
export const initialCircuit=():CircuitState=>({schema:1,phase:'closed',consecutiveFailures:0,remoteAttempts:0,probes:0,probeAfter:null,firstFailure:null,observations:[]});
export const circuitPolicy={failures:2,cooldownMs:600,probes:1,remoteCalls:4};
export function circuitError(code:CircuitCode){return Object.assign(new Error(code),{code});}
export function circuitFailure(error:unknown):CircuitCode{const value=error&&typeof error==='object'?error as Record<string,unknown>:{};const parsed=circuitCode.safeParse(value.code??(error instanceof Error?error.message:undefined));return parsed.success?parsed.data:'data_unavailable';}
export const temporary=(code:CircuitCode)=>['mcp_unavailable','mcp_connection','mcp_timeout'].includes(code);
`;
export const circuitSourcesSource=String.raw`import {z} from 'zod';
import {salesFixture} from './sales-data';
export function resolveSources(hasData:boolean,data:unknown):{primary:unknown;backup:unknown}{
 const value=hasData?data:salesFixture;
 if(value&&typeof value==='object'&&!Array.isArray(value)&&('primary'in value||'backup'in value)){
  if(!Object.hasOwn(value,'primary')||!Object.hasOwn(value,'backup'))throw new Error('circuit_sources');
  const parsed=z.object({primary:z.unknown(),backup:z.unknown()}).strict().parse(value);return {primary:parsed.primary,backup:parsed.backup};
 }
 return {primary:value,backup:value};
}
`;
export const circuitReadSource=String.raw`import type {Adapters} from './contracts';
import {querySchema,type Query} from './sales-query-contract';
import {queryMcp,initializeMcp,discoverMcp,closeMcp} from './mcp-client';
import {circuitPolicy,circuitError,circuitFailure,temporary,type CircuitState,type CircuitCode} from './circuit-contract';
export async function openCircuit(adapters:Adapters,state:CircuitState,save:()=>Promise<void>,alternative?:(query:Query)=>Promise<unknown>){
 let tools:unknown[]=[];try{await initializeMcp(adapters);tools=await discoverMcp(adapters);}catch(error){try{await closeMcp(adapters);}catch{}throw error;}let active=true;
 const observe=async(route:'primary'|'probe'|'backup'|'blocked',query:Query,ok:boolean,code:CircuitCode|null,callId:string)=>{state.observations.push({route,query,ok,code,callId});await save();};
 const fallback=async(query:Query,reason:CircuitCode,callId:string)=>{
  if(!alternative)throw circuitError(reason);
  try{const fact=await alternative(query);await observe('backup',query,true,null,callId);return fact;}catch(error){const code=circuitFailure(error);await observe('backup',query,false,code,callId);throw circuitError(code);}
 };
 return {
  state,tools,
  async read(value:unknown,callId=''){
   if(!active)throw circuitError('circuit_closed');
   const parsed=querySchema.safeParse(value);if(!parsed.success)throw circuitError('invalid_arguments');const query=parsed.data;
   const resources=await adapters.resources();if(resources.remaining.timeMs<100||resources.remaining.maxSteps<4)throw circuitError('circuit_budget');
   if(state.phase==='half-open'){await observe('blocked',query,false,'circuit_probe_busy',callId);return fallback(query,'circuit_probe_busy',callId);}
   const probing=state.phase==='open';
   if(probing&&(state.probeAfter===null||Date.now()<state.probeAfter||state.probes>=circuitPolicy.probes)){await observe('blocked',query,false,'circuit_open',callId);return fallback(query,'circuit_open',callId);}
   if(state.remoteAttempts>=circuitPolicy.remoteCalls)throw circuitError('circuit_budget');
   if(probing){state.phase='half-open';state.probes++;}
   state.remoteAttempts++;await save();
   try{
    const fact=await queryMcp(adapters,query);state.phase='closed';state.consecutiveFailures=0;state.probeAfter=null;await observe(probing?'probe':'primary',query,true,null,callId);return fact;
   }catch(error){
    const code=circuitFailure(error);
    if(temporary(code)){state.firstFailure??=code;state.consecutiveFailures++;if(probing||state.consecutiveFailures>=circuitPolicy.failures){state.phase='open';state.probeAfter=Date.now()+circuitPolicy.cooldownMs;}}
    else if(probing){state.phase='open';state.probeAfter=Date.now()+circuitPolicy.cooldownMs;}
    await observe(probing?'probe':'primary',query,false,code,callId);if(temporary(code))return fallback(query,code,callId);throw circuitError(code);
   }
  },
  async close(){active=false;await closeMcp(adapters);},
 };
}
`;
export const circuitLabSource=String.raw`import {z} from 'zod';
import type {Adapters} from './contracts';
import {querySchema,type Receipt} from './sales-query-contract';
import {dispatch} from './tools';
import type {CircuitState} from './circuit-contract';
// Provided driver: every observation dispatches the same registered query used by the Agent.
export async function runCircuitLab(text:string,adapters:Adapters,state:CircuitState){
 const step=z.union([z.object({query:querySchema}).strict(),z.object({waitMs:z.number().int().min(0).max(5000)}).strict(),z.object({parallel:z.array(querySchema).min(1).max(3)}).strict()]);
 const plan=z.object({steps:z.array(step).min(1).max(8)}).strict().parse(JSON.parse(text)),receipts:Receipt[]=[];
 for(const [index,action]of plan.steps.entries()){
  if('waitMs'in action){await adapters.wait(action.waitMs);continue;}
  const run=(query:z.infer<typeof querySchema>,part=0)=>dispatch({type:'function_call',call_id:'circuit_'+index+'_'+part,name:'query_sales',arguments:JSON.stringify(query)},adapters);
  if('parallel'in action)receipts.push(...await Promise.all(action.parallel.map(run)));else receipts.push(await run(action.query));
 }
 return {circuit:state,receipts,facts:receipts.flatMap(r=>r.result.ok?[r.result.fact]:[]),missing:receipts.filter(r=>!r.result.ok)};
}
`;
export const circuitFallbackSource=String.raw`import type {Adapters} from './contracts';
import {querySchema,queryFactSchema,factKey,type Query} from './sales-query-contract';
import {querySales} from './sales-query';
import {circuitError} from './circuit-contract';
// This is a controlled course mirror, not a connection to another production database.
export const fallbackPolicy={enabled:true,months:['2026-09','2026-10']};
export function authorizeFallback(query:Query){if(!fallbackPolicy.months.includes(query.month))throw circuitError('mcp_permission');}
export function registerFallback(adapters:Adapters,primary:unknown,backup:unknown){
 adapters.registerTool('query_sales_backup',(input:unknown)=>{
  const query=querySchema.parse(input);authorizeFallback(query);
  try{return {candidate:querySales(backup,query)};}catch{return {candidate:null};}
 });
 let sequence=0;
 return async(query:Query)=>{
  authorizeFallback(query);if(!fallbackPolicy.enabled||backup===null)throw circuitError('fallback_unavailable');
  let expected:unknown;try{expected=querySales(primary,query);}catch{throw circuitError('fallback_unavailable');}
  const remaining=(await adapters.resources()).remaining;if(remaining.timeMs<100||remaining.maxSteps<2)throw circuitError('circuit_budget');
  const result=await adapters.tool('query_sales_backup',query,'backup-read-'+(++sequence));
  const candidate=result&&typeof result==='object'?'candidate'in result?result.candidate:undefined:undefined;
  const parsed=queryFactSchema.safeParse(candidate),known=queryFactSchema.safeParse(expected);
  if(!parsed.success||!known.success||factKey(parsed.data)!==factKey(known.data))throw circuitError('fallback_not_equivalent');
  return parsed.data;
 };
}
`;
