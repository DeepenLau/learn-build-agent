export const taskContractSource=String.raw`import { z } from 'zod';
import { factSchema } from './sales-query-contract';
import { taskContextSchema } from './task-context';
import { reportSchema,parseReport } from './report';
export const taskId=z.string().regex(/^[A-Za-z0-9_-]{1,40}$/);
export const taskIdentity=z.object({projectId:z.string(),version:z.string(),sourceDigest:z.string().regex(/^[a-f0-9]{64}$/)}).strict();
export const taskRuntime=z.object({mode:z.enum(['simulated','real']),model:z.object({provider:z.enum(['openai','deepseek']),model:z.string().min(1).max(120)}).strict().nullable()}).strict().refine(runtime=>runtime.mode==='simulated'?runtime.model===null:runtime.model!==null,'运行模式与模型身份不一致');
export const taskApproval=z.object({id:z.string(),requestId:z.string(),binding:z.string().regex(/^[a-f0-9]{64}$/),expiresAt:z.number().int(),status:z.enum(['pending','approved','rejected','expired','revoked','cancelled']),effect:z.object({key:z.string().regex(/^[a-f0-9]{64}$/),status:z.enum(['requested','confirmed','unknown','not_started']),filename:z.string(),message:z.string()}).strict().nullable()}).strict();
export const taskSchema=z.object({schema:z.literal(1),id:taskId,project:taskIdentity,runtime:taskRuntime,question:z.string().trim().min(1).max(1000),queryContext:taskContextSchema,createdAt:z.number().int().nonnegative(),updatedAt:z.number().int().nonnegative(),position:z.enum(['query','report','approval','delivery','complete','needs-review','blocked']),facts:z.array(factSchema).max(20),report:reportSchema.nullable(),approval:taskApproval.nullable()}).strict().superRefine((state,ctx)=>{
 const invalid=()=>ctx.addIssue({code:z.ZodIssueCode.custom,message:'执行位置与已核事实/报告不一致'});
 if(state.position==='query'&&(state.facts.length||state.report||state.approval))invalid();
 if(state.position==='report'&&(!state.facts.length||state.report||state.approval))invalid();
 if(['approval','delivery','complete','needs-review'].includes(state.position)&&(!state.facts.length||!state.report))invalid();
 if(['delivery','complete','needs-review'].includes(state.position)&&!state.approval)invalid();
 if(state.position==='complete'&&state.approval?.effect?.status!=='confirmed')invalid();
 if(state.position==='needs-review'&&!['unknown','requested'].includes(state.approval?.effect?.status??''))invalid();
 if(state.report){try{parseReport(JSON.stringify(state.report),state.facts);}catch{invalid();}}
});
export type TaskState=z.infer<typeof taskSchema>;
export interface TaskAdapter {
 context():Promise<z.infer<typeof taskIdentity>&{now:number;runtime:z.infer<typeof taskRuntime>&{configured:boolean}}>;
 lock(id:string):Promise<boolean>;
 load(id:string):Promise<{revision:number;state:unknown}|null>;
 save(id:string,revision:number,state:TaskState):Promise<{revision:number;state:unknown}>;
 list():Promise<{id:string;revision:number}[]>;
}
`;
export const taskRunSource=String.raw`import { z } from 'zod';
import type { Adapters } from './contracts';
import { taskId,taskSchema,type TaskAdapter } from './task-contract';
import { advanceProgress } from './task-progress';
import { captureTaskContext } from './task-context';
import { createTaskState,readTaskState } from './task-snapshot';
import { approvalSnapshot,ensureTaskReport,readTaskReport } from './task-approval';
import { runReportCommand } from './report-approval';
const commandSchema=z.discriminatedUnion('action',[
 z.object({action:z.literal('task-start'),id:taskId,question:z.string().trim().min(1).max(1000)}).strict(),
 z.object({action:z.literal('task-resume'),id:taskId,steps:z.number().int().min(1).max(2).default(1)}).strict(),
 z.object({action:z.literal('task-inspect'),id:taskId}).strict(),
 z.object({action:z.literal('task-request'),id:taskId,requestId:z.string().regex(/^[A-Za-z0-9_-]{1,80}$/),ttlMs:z.number().int().min(1000).max(600000)}).strict(),
]);
export async function runTaskCommand(input:unknown,adapters:Adapters & {task?:TaskAdapter},instructions:string){
 const command=commandSchema.parse(input),io=adapters.task;if(!io)throw new Error('task_unavailable');
 await io.lock(command.id);const context=await io.context();
 const project={projectId:context.projectId,version:context.version,sourceDigest:context.sourceDigest};
 let envelope=await io.load(command.id);
 if(command.action==='task-start'){
  if(envelope)throw new Error('task_exists：请选择新任务标识');
  const state=await createTaskState(command.id,command.question,io,await captureTaskContext(adapters));
  envelope=await io.save(command.id,0,taskSchema.parse(state));return {task:state,revision:envelope.revision,persisted:true};
 }
 if(!envelope)throw new Error('task_missing');
 let state=readTaskState(envelope.state,command.id);
 if(JSON.stringify(state.project)!==JSON.stringify(project))throw new Error('task_source_changed：请恢复对应工程检查点，或明确开始新任务；不会自动回滚代码');
 if(command.action==='task-request'){
  if(!state.report)throw new Error('task_report_missing：请先完成报告阶段');
  let record=await readTaskReport({...state,approval:null},adapters);if(!record)throw new Error('task_report_missing：请先继续到待审批阶段');
  if(record.effect&&record.effect.status!=='not_started')throw new Error('task_effect_recorded：已有交付记录，请先人工核对，不重新请求交付');
  if(record.state.subject.requestId===command.requestId){if(state.approval?.binding===record.binding)throw new Error('report_new_request_required');}
  else{await runReportCommand({action:'request',id:record.state.subject.reportId,requestId:command.requestId,ttlMs:command.ttlMs},adapters,instructions);record=(await readTaskReport({...state,approval:null},adapters))!;}
  state={...state,approval:approvalSnapshot(record),position:'approval',updatedAt:context.now};envelope=await io.save(command.id,envelope.revision,taskSchema.parse(state));return {task:state,revision:envelope.revision,persisted:true};
 }
 if(command.action==='task-inspect'){
  if(state.approval){const record=await readTaskReport(state,adapters);if(!record)throw new Error('task_report_missing');if(state.position==='complete'&&record.effect?.status!=='confirmed')throw new Error('task_effect_mismatch：当前交付账本不能确认完成，请人工核对');}
  return {task:state,revision:envelope.revision,persisted:true};
 }
 const requireModel=()=>{if(state.runtime.mode!==context.runtime.mode||JSON.stringify(state.runtime.model)!==JSON.stringify(context.runtime.model)||state.runtime.mode==='real'&&!context.runtime.configured)throw new Error('task_configuration：需恢复任务原来的模式与有效模型配置；已有事实仍可读取');};
 for(let step=0;step<command.steps;step++){
  if(state.position==='query'||state.position==='report'){
   requireModel();const next=await advanceProgress(state,state.question,adapters,instructions);
   state=readTaskState({...state,...next,updatedAt:context.now});
  }else if(['approval','delivery','complete','needs-review'].includes(state.position)){
   let record=state.approval?await readTaskReport(state,adapters):await ensureTaskReport(state,adapters);
   if(!record)throw new Error('task_report_missing');
   if(record.effect&&['confirmed','requested','unknown'].includes(record.effect.status)){
    state={...state,approval:approvalSnapshot(record),position:record.effect.status==='confirmed'?'complete':'needs-review'};
   }else{
    if(context.now>=record.state.subject.expiresAt)throw new Error('report_expired：批准已过期，请明确重新请求审批');
    const decision=record.grant?.binding===record.binding?record.grant.decision:undefined;
    if(decision&&record.state.status!==decision){
     const action=({approved:'approve',rejected:'reject',revoked:'revoke',cancelled:'cancel'} as const)[decision];
     await runReportCommand({action,id:record.state.subject.reportId},adapters,instructions);
     record=(await readTaskReport(state,adapters))!;
    }
    if(record.state.status==='approved'&&record.grant?.decision==='approved'){
     if(state.position==='delivery'){
      await runReportCommand({action:'deliver',id:record.state.subject.reportId},adapters,instructions);
      record=(await readTaskReport(state,adapters))!;
      state={...state,approval:approvalSnapshot(record),position:record.effect?.status==='confirmed'?'complete':record.effect?.status==='not_started'?'delivery':'needs-review'};
     }else state={...state,approval:approvalSnapshot(record),position:'delivery'};
    }else state={...state,approval:approvalSnapshot(record),position:'approval'};
   }
  }else break;
  state=taskSchema.parse({...state,updatedAt:context.now});envelope=await io.save(command.id,envelope.revision,state);
  if(state.position==='complete'||state.position==='needs-review'||state.position==='approval'&&state.approval)break;
 }
 return {task:state,revision:envelope.revision,persisted:true};
}
`;
