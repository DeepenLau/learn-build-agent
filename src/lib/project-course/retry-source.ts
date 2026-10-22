export const retryContractSource=String.raw`import { z } from 'zod';
import { factSchema } from './sales-query-contract';
const nonnegative=z.number().int().nonnegative();
export const resourceSchema=z.object({timeMs:nonnegative,outputChars:nonnegative,maxOutputTokens:nonnegative,maxRequests:nonnegative,maxSteps:nonnegative,maxAnalysisAttempts:nonnegative}).strict();
export type Resources=z.infer<typeof resourceSchema>;
export const retryLimits:Resources={timeMs:12000,outputChars:32000,maxOutputTokens:16000,maxRequests:8,maxSteps:64,maxAnalysisAttempts:2};
export const zeroResources=():Resources=>({timeMs:0,outputChars:0,maxOutputTokens:0,maxRequests:0,maxSteps:0,maxAnalysisAttempts:0});
export interface ResourceAdapter {resources(limits?:Partial<Resources>):Promise<{used:Resources;remaining:Resources}>;wait(ms:number):Promise<unknown>}
export const failureSchema=z.object({code:z.enum(['configuration','invalid_request','unsupported','budget','authentication','permission','balance','model','rate_limit','timeout','network','upstream','incomplete','stream_interrupted','response_format','stopped','analysis_compile','analysis_runtime','analysis_validation','unknown','interrupted','unfinished','effect_unknown']),retryAfterMs:nonnegative.optional(),remainingMs:nonnegative.optional()}).strict();
export type Failure=z.infer<typeof failureSchema>;
export const attemptSchema=z.object({number:z.number().int().min(1).max(8),stage:z.enum(['query','report']),operation:z.literal('model'),status:z.enum(['pending','succeeded','failed']),failure:failureSchema.nullable(),waitMs:nonnegative.optional()}).strict();
export const retryStateSchema=z.object({schema:z.literal(1),status:z.enum(['ready','running','handoff','finished']),firstError:failureSchema.nullable(),toolAttempts:z.array(z.object({name:z.string().regex(/^[a-z][a-z0-9_]{0,63}$/),callId:z.string().max(160),status:z.enum(['succeeded','failed']),failure:failureSchema.nullable(),analysisId:z.string().regex(/^[A-Za-z0-9:_-]{1,160}$/).optional()}).strict()).max(8),used:resourceSchema,attempts:z.array(attemptSchema).max(8),facts:z.array(factSchema).max(20),handoff:z.object({taskId:z.string(),question:z.string(),firstError:failureSchema,lastPosition:z.string(),unfinished:z.array(z.string()).max(4),effects:z.array(z.object({id:z.string(),status:z.enum(['requested','unknown','confirmed','not_started'])}).strict()).max(1),reason:z.string().max(120),costUncertain:z.boolean()}).strict().nullable()}).strict().superRefine((state,ctx)=>{
 if(state.attempts.some((a,i)=>a.number!==i+1||a.status==='failed'&&!a.failure||a.status!=='failed'&&a.failure))ctx.addIssue({code:z.ZodIssueCode.custom,message:'尝试序号或失败记录无效'});
 const failures=[...state.attempts,...state.toolAttempts].flatMap(a=>a.failure?[a.failure]:[]);
 if(Boolean(state.firstError)!==Boolean(failures.length)||state.firstError&&!failures.some(f=>JSON.stringify(f)===JSON.stringify(state.firstError)))ctx.addIssue({code:z.ZodIssueCode.custom,message:'first_error_mismatch'});
 if((state.status==='handoff')!==Boolean(state.handoff)||state.status==='ready'&&state.attempts.some(a=>a.status==='pending'))ctx.addIssue({code:z.ZodIssueCode.custom,message:'交接状态或未完成尝试无效'});
});
export type RetryState=z.infer<typeof retryStateSchema>;
export const initialRetry=():RetryState=>({schema:1,status:'ready',firstError:null,toolAttempts:[],used:zeroResources(),attempts:[],facts:[],handoff:null});
`;
export const retryPolicySource=String.raw`import { failureSchema,type Failure } from './retry-contract';
export function safeFailure(error:unknown):Failure {
 const value=error&&typeof error==='object'?error as Record<string,unknown>:{};
 const parsed=failureSchema.safeParse({code:value.code,...(value.retryAfterMs!==undefined?{retryAfterMs:value.retryAfterMs}:{}),...(value.remainingMs!==undefined?{remainingMs:value.remainingMs}:{})});
 return parsed.success?parsed.data:{code:'unknown'};
}
export function nextAction(failure:Failure,remainingMs:number,sameFailures:number,idempotent:boolean,effect:'not_started'|'requested'|'confirmed'|'unknown'): {kind:'handoff'|'repair';reason:string}|{kind:'wait';ms:number} {
 if(!idempotent||effect!=='not_started')return {kind:'handoff' as const,reason:'先核对已发生或无法确认的影响'};
 if(sameFailures>=3)return {kind:'handoff' as const,reason:'同类失败已达三次'};
 if(['analysis_compile','analysis_runtime','analysis_validation'].includes(failure.code))return {kind:'repair' as const,reason:'只修复当前片段，沿用独立核验和两次分析上限'};
 if(!['rate_limit','network','upstream'].includes(failure.code))return {kind:'handoff' as const,reason:'此错误不能靠自动等待解决'};
 const ms=failure.code==='rate_limit'?failure.retryAfterMs:100*2**Math.max(0,sameFailures-1);
 if(ms===undefined)return {kind:'handoff' as const,reason:'服务没有给出明确等待时间'};
 if(ms>=Math.min(remainingMs,failure.remainingMs??remainingMs))return {kind:'handoff' as const,reason:'等待将用完剩余执行时间'};
 return {kind:'wait' as const,ms};
}
`;
export const retryRunSource=String.raw`import type { Adapters,ModelRequest,ModelResponse } from './contracts';
import type { TaskState } from './task-contract';
import { retryLimits,zeroResources,type Resources,type Failure } from './retry-contract';
import { nextAction,safeFailure } from './retry-policy';
import { factSchema,factKey } from './sales-query-contract';
export function handoff(state:TaskState,failure:Failure,reason:string,costUncertain=false){
 state.retry.status='handoff';
 state.retry.handoff={taskId:state.id,question:state.question,firstError:state.retry.firstError??failure,lastPosition:state.position,unfinished:[state.position==='query'?'完成查询并核对答复':state.position==='report'?'生成并核对报告':'核对交付记录'],effects:state.approval?.effect?[{id:state.approval.id,status:state.approval.effect.status}]:[],reason,costUncertain};
}
export async function retrySession(state:TaskState,adapters:Adapters,save:()=>Promise<void>){
 const ledger=state.retry;if(ledger.status!=='ready')return null;
 const base=await adapters.resources(),before={...ledger.used};
 const remaining=Object.fromEntries(Object.entries(retryLimits).map(([key,max])=>[key,Math.max(0,max-before[key as keyof Resources])])) as Resources;
 // Keep enough steps for state settlement; resource limits never become business success.
 if(remaining.timeMs<100||remaining.maxRequests===0||remaining.maxSteps<6||remaining.outputChars<6000||remaining.maxOutputTokens<128){handoff(state,{code:'budget'},'累计执行额度不足');await save();return null;}
 await adapters.resources(remaining);
 ledger.status='running';await save();
 const account=async()=>{const current=await adapters.resources();for(const key of Object.keys(before) as (keyof Resources)[])ledger.used[key]=before[key]+Math.max(0,current.used[key]-base.used[key]);return current;};
 const persist=async()=>{await account();await save();};
 const call=async(request:ModelRequest):Promise<ModelResponse>=>{
  if(ledger.status!=='running')throw new Error('retry_closed');
  for(;;){
   const resources=await account();
   if(ledger.attempts.length>=8||resources.remaining.maxRequests===0||resources.remaining.maxSteps<6||resources.remaining.timeMs<100||resources.remaining.outputChars<6000||resources.remaining.maxOutputTokens<128){handoff(state,{code:'budget'},'累计执行额度不足');await save();throw Object.assign(new Error('retry_handoff'),{code:'budget'});}
   const attempt={number:ledger.attempts.length+1,stage:state.position as 'query'|'report',operation:'model' as const,status:'pending' as 'pending'|'succeeded'|'failed',failure:null as Failure|null,waitMs:undefined as number|undefined};
   ledger.attempts.push(attempt);await persist();
   let stream:AsyncIterator<string,ModelResponse>|undefined;
   try{
    stream=adapters.stream({...request,max_output_tokens:Math.min(request.max_output_tokens,resources.remaining.maxOutputTokens-64)});
    let text='';
    for(;;){const chunk=await stream.next();if(chunk.done){if(chunk.value.output_text!==text)throw Object.assign(new Error('stream_mismatch'),{code:'response_format'});attempt.status='succeeded';await persist();return chunk.value;}text+=chunk.value;}
   }catch(error){
    const failure=safeFailure(error);attempt.status='failed';attempt.failure=failure;ledger.firstError??=failure;
    const current=await account(),same=ledger.attempts.filter(a=>a.failure?.code===failure.code).length;
    const next=nextAction(failure,Math.max(0,current.remaining.timeMs-100),same,true,'not_started');
    if(next.kind!=='wait'){handoff(state,failure,next.reason);await save();throw Object.assign(new Error('retry_handoff'),{code:failure.code});}
    attempt.waitMs=next.ms;await save();await adapters.wait(next.ms);
   }finally{await stream?.return?.();}
  }
 };
 const wrapped:Adapters={...adapters,model:call,stream:async function*(request){const response=await call(request);yield response.output_text;return response;},tool:async(name,args,callId)=>{
  if(ledger.status!=='running')throw new Error('retry_closed');
  let value:unknown;
  try{value=await adapters.tool(name,args,callId);}catch(error){const failure=safeFailure(error);ledger.firstError??=failure;ledger.toolAttempts.push({name,callId:callId??'',status:'failed',failure});await persist();throw error;}
  const object=value&&typeof value==='object'?value as Record<string,unknown>:{};
  const failure=object.ok===false?safeFailure(object):null;
  if(failure)ledger.firstError??=failure;
  ledger.toolAttempts.push({name,callId:callId??'',status:failure?'failed':'succeeded',failure,...(typeof object.analysisId==='string'&&/^[A-Za-z0-9:_-]{1,160}$/.test(object.analysisId)?{analysisId:object.analysisId}:{})});
  await persist();
  const parsed=factSchema.safeParse(object.ok===true?object.fact:value);
  if(parsed.success&&!ledger.facts.some(f=>factKey(f)===factKey(parsed.data))){ledger.facts.push(parsed.data);await persist();}
  return value;
 }};
 return {adapters:wrapped,ledger,finish:async()=>{await account();ledger.used.maxSteps++;if(ledger.status==='running')ledger.status='ready';},fail:async(error:unknown)=>{await account();ledger.used.maxSteps++;if(ledger.status!=='handoff')handoff(state,safeFailure(error),'本次自动链未完成；保留成果交由人工核对');}};
}
`;
