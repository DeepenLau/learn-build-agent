export const analysisRepairContractSource = String.raw`import { z } from 'zod';
import { analysisTools, analysisReceiptSchema, type AnalysisData, type AnalysisExecution } from './analysis-contract';
export interface RepairContext { callId:string; analyze(request:{code:string;data:AnalysisData;name:string;regressions?:AnalysisData[];repairOf?:{id:string;baseDigest:string}}):Promise<AnalysisExecution> }
export const patchSchema = z.object({
  analysisId: z.string().min(1).max(160), baseDigest: z.string().regex(/^[a-f0-9]{64}$/), target: z.literal('analysis.ts'),
  find: z.string().min(1).max(200).refine(value => !/[\n\r\u2028\u2029]/.test(value), 'one line only'),
  replace: z.string().max(200).refine(value => !/[\n\r\u2028\u2029]/.test(value), 'one line only'),
}).strict();
export type RepairPatch = z.infer<typeof patchSchema>;
export const repairTool = { type: 'function', name: 'repair_analysis', description: '仅修复本次失败分析片段。使用失败回执的 analysisId 和 baseDigest，target固定analysis.ts；find必须唯一匹配原片段中的一处单行文本，replace仅改这处。不能传数据、权限、预算、工程文件或系统命令。程序实际重跑并独立核对，声称已修复不算成功。', parameters: { type: 'object', properties: { analysisId: {type:'string'}, baseDigest: {type:'string'}, target: {type:'string',enum:['analysis.ts']}, find: {type:'string',minLength:1,maxLength:200}, replace: {type:'string',maxLength:200} }, required:['analysisId','baseDigest','target','find','replace'], additionalProperties:false }, strict:false };
export const repairTools = [...analysisTools, repairTool];
export const repairReceiptSchema = z.discriminatedUnion('ok', [
  analysisReceiptSchema.options[0].extend({ review: z.unknown().optional() }),
  analysisReceiptSchema.options[1].extend({ repair: z.unknown().optional(), review: z.unknown().optional() }),
]);
`;
export const analysisPatchSource = String.raw`import { patchSchema, type RepairPatch } from './analysis-repair-contract';
export function applyAnalysisPatch(original: {code:string;sourceDigest:string}, value:unknown): {code:string;change:{line:number;before:string;after:string}} {
  const patch: RepairPatch = patchSchema.parse(value);
  if (patch.baseDigest !== original.sourceDigest) throw new Error('repair_stale_base');
  if (patch.find === patch.replace) throw new Error('repair_no_change');
  const offset = original.code.indexOf(patch.find);
  if (offset < 0 || original.code.indexOf(patch.find, offset + 1) >= 0) throw new Error('repair_ambiguous_target');
  const code = original.code.slice(0, offset) + patch.replace + original.code.slice(offset + patch.find.length);
  return { code, change: { line: original.code.slice(0, offset).split('\n').length, before: patch.find, after: patch.replace } };
}
`;
export const analysisRepairToolSource = String.raw`import type { Adapters } from './contracts';
import { callSchema } from './sales-query-contract';
import { analysisArgsSchema, analysisTool, type AnalysisExecution } from './analysis-contract';
import { repairTool, patchSchema, repairReceiptSchema, type RepairContext as AnalysisContext } from './analysis-repair-contract';
import { runAnalysis } from './analysis-run';
import { dispatch as dispatchSales } from './tools';
import { applyAnalysisPatch } from './analysis-patch';
import { salesFixture } from './sales-data';
import { analysisRegressions } from './analysis-regressions';
import { salesByRegion } from './sales-query';

type Captured = { request: Parameters<AnalysisContext['analyze']>[0]; execution: AnalysisExecution };
const object = (value:unknown):Record<string,unknown> => value && typeof value === 'object' && !Array.isArray(value) ? value as Record<string,unknown> : {};
export function registerAnalysis(adapters: Adapters) {
  const source: unknown = JSON.parse(JSON.stringify(adapters.hasData ? adapters.data : salesFixture));
  const pending = new Map<string, {captured:Captured;filters:unknown}>();
  adapters.registerTool(analysisTool.name, async (args:unknown, context?:AnalysisContext) => {
    if (!context?.analyze) throw new Error('analysis_unavailable');
    const parsed=analysisArgsSchema.parse(args); let captured: Captured | undefined;
    const result=repairReceiptSchema.parse(await runAnalysis(source,parsed,{callId:context.callId,analyze:async request=>{
      const execution=await context.analyze(request);captured={request,execution};return execution;
    }},analysisRegressions));
    if(result.ok || !captured) return result;
    const failure=object(result.failure), kind=String(failure.kind);
    // Only typed execution/validation evidence is sent back; arbitrary exception text stays local.
    const safe={kind,code:result.code,fields:Array.isArray(failure.fields)?failure.fields:[],...(failure.source?{source:failure.source}:{})};
    if(!['compile','runtime','validation'].includes(kind))return {...result,failure:safe};
    pending.set(captured.execution.snapshot.id,{captured,filters:parsed.filters});
    return {...result,failure:safe,repair:{analysisId:captured.execution.snapshot.id,baseDigest:captured.execution.snapshot.sourceDigest,...safe,goal:{current:salesByRegion(source,parsed.filters),regressions:analysisRegressions.map(input=>salesByRegion({dataset:input.dataset,rows:input.rows},input.filters))}}};
  });
  adapters.registerTool(repairTool.name,async(args:unknown,context?:AnalysisContext)=>{
    if(!context?.analyze)throw new Error('analysis_unavailable');
    const patch=patchSchema.parse(args), saved=pending.get(patch.analysisId);
    if(!saved)return{ok:false,code:'repair_unknown_analysis'};
    pending.delete(patch.analysisId);
    let changed: ReturnType<typeof applyAnalysisPatch>;
    try{changed=applyAnalysisPatch(saved.captured.execution.snapshot,patch);}catch(error){return{ok:false,code:error instanceof Error?error.message:'repair_invalid_patch'};}
    let executed:AnalysisExecution|undefined;
    const result=repairReceiptSchema.parse(await runAnalysis(source,{filters:saved.filters,code:changed.code},{callId:context.callId,analyze:async request=>{
      executed=await context.analyze({...request,data:saved.captured.request.data,regressions:saved.captured.request.regressions,repairOf:{id:patch.analysisId,baseDigest:patch.baseDigest}});return executed;
    }},saved.captured.request.regressions));
    const failure=!result.ok?object(result.failure):{};
    return{...result,...(!result.ok?{failure:{kind:failure.kind,code:result.code,fields:failure.fields??[],...(failure.source?{source:failure.source}:{})}}:{}),review:{before:saved.captured.execution.snapshot.id,after:executed?.snapshot.id,accepted:result.ok,change:changed.change}};
  });
}
export async function dispatch(value:unknown,adapters:Adapters) {
  const call=callSchema.parse(value),callId=call.call_id;
  if(call.name!==analysisTool.name&&call.name!==repairTool.name)return dispatchSales(value,adapters);
  let decoded:unknown;try{decoded=JSON.parse(call.arguments);}catch{return{callId,result:{ok:false as const,code:'invalid_json'}};}
  const args=(call.name===repairTool.name?patchSchema:analysisArgsSchema).safeParse(decoded);
  if(!args.success)return{callId,result:{ok:false as const,code:'invalid_arguments'}};
  try{const result=repairReceiptSchema.safeParse(await adapters.tool(call.name,args.data,callId));return{callId,result:result.success?result.data:{ok:false as const,code:'invalid_result'}};}
  catch{return{callId,result:{ok:false as const,code:'analysis_failed'}};}
}
`;

export const analysisRegressionsSource = String.raw`import type { AnalysisData } from './analysis-contract';
// These two provided examples are task inputs, not current business facts.
export const analysisRegressions: AnalysisData[] = [
  {dataset:'analysis-regression-empty-v1',filters:{month:'2026-09',region:'华南',channel:'offline'},rows:[]},
  {dataset:'analysis-regression-zero-v1',filters:{month:'2026-09',region:'华南',channel:'online'},rows:[{id:'known-zero',month:'2026-09',region:'华南',channel:'online',product:'A',amountCents:0,quantity:1}]},
];
`;
export const analysisReviewSource = String.raw`import { regionFactSchema, factKey, type RegionFact } from './sales-query-contract';
import { salesByRegion } from './sales-query';
import type { AnalysisData } from './analysis-contract';
const object=(value:unknown):Record<string,unknown>=>value&&typeof value==='object'&&!Array.isArray(value)?value as Record<string,unknown>:{};
export function reviewAnalysis(value:unknown,expected:RegionFact,regressions?:readonly AnalysisData[]) {
  const envelope=object(value), current=regressions?envelope.current:value;
  const parsed=regionFactSchema.safeParse(current);
  if(!parsed.success)return{ok:false as const,fields:parsed.error.issues.map(issue=>'current.'+issue.path.join('.'))};
  if(factKey(parsed.data)!==factKey(expected))return{ok:false as const,fields:['current.fact']};
  if(regressions){
    if(Object.keys(envelope).some(key=>!['current','regressions'].includes(key))||!Array.isArray(envelope.regressions)||envelope.regressions.length!==regressions.length)return{ok:false as const,fields:['regressions']};
    for(const [index,input] of regressions.entries()){
      const actual=regionFactSchema.safeParse(envelope.regressions[index]);
      const known=salesByRegion({dataset:input.dataset,rows:input.rows},input.filters);
      if(!actual.success||factKey(actual.data)!==factKey(known))return{ok:false as const,fields:['regressions.'+index]};
    }
  }
  return{ok:true as const,fact:parsed.data};
}
`;
