export const taskProgressSource=String.raw`import type { Adapters } from './contracts';
import type { Fact } from './sales-query-contract';
import type { Report } from './report';
import { composeReport } from './report';
import { answerQuestion } from './conversation';
import { captureTaskContext, type TaskContext } from './task-context';
export interface TaskProgress {position:string;facts:Fact[];report:Report|null;queryContext?:TaskContext}
export async function advanceProgress(state:TaskProgress,question:string,adapters:Adapters,instructions:string):Promise<TaskProgress>{
 if(state.position==='query'){
  const context=state.queryContext??null;
  const scoped={...adapters,session:{id:context?.id??'task-question',load:async()=>context,save:async()=>{}}};
  const result=await answerQuestion(question,scoped,instructions);
  const complete='facts' in result&&result.facts.length>0&&result.errors.length===0&&!result.facts.some(fact=>'kind' in fact&&fact.kind==='comparison'&&fact.status==='incomplete');
  return {...state,facts:'facts' in result?result.facts:[],position:complete?'report':'blocked'};
 }
 if(state.position==='report'){
  if(!state.facts.length)throw new Error('task_dependency：报告必须先有查询事实');
  const {report}=await composeReport(question,state.facts,adapters);return {...state,report,position:'approval'};
 }
 return state;
}
export async function runProgress(question:string,adapters:Adapters,instructions:string){
 let state:TaskProgress={position:'query',facts:[],report:null,queryContext:await captureTaskContext(adapters)};
 for(let step=0;step<2;step++){
  if(!['query','report'].includes(state.position))break;
  state=await advanceProgress(state,question,adapters,instructions);
 }
 return state;
}
`;
export const taskEphemeralSource=String.raw`import { z } from 'zod';
import type { Adapters } from './contracts';
import { runProgress } from './task-progress';
const commandSchema=z.object({action:z.literal('task-start'),id:z.string().regex(/^[A-Za-z0-9_-]{1,40}$/),question:z.string().trim().min(1).max(1000)}).strict();
export async function runTaskCommand(input:unknown,adapters:Adapters,instructions:string){
 const command=commandSchema.parse(input),progress=await runProgress(command.question,adapters,instructions);
 return {task:{id:command.id,question:command.question,...progress},persisted:false};
}
`;
export const taskSnapshotSource=String.raw`import type { TaskAdapter,TaskState } from './task-contract';
import { taskSchema } from './task-contract';
import type { TaskContext } from './task-context';
export function readTaskState(value:unknown,id?:string):TaskState{
 const parsed=taskSchema.safeParse(value);
 if(!parsed.success||id!==undefined&&parsed.data.id!==id)throw new Error('task_invalid：检查点字段或执行位置无效，原记录未覆盖');
 return parsed.data;
}
export async function createTaskState(id:string,question:string,io:TaskAdapter,queryContext:TaskContext=null):Promise<TaskState>{
 const context=await io.context();
 if(context.runtime.mode==='real'&&(!context.runtime.configured||!context.runtime.model))throw new Error('task_configuration：开始真实任务需要有效的当前模型配置');
 return readTaskState({schema:1,id,question,queryContext,project:{projectId:context.projectId,version:context.version,sourceDigest:context.sourceDigest},runtime:{mode:context.runtime.mode,model:context.runtime.model},createdAt:context.now,updatedAt:context.now,position:'query',facts:[],report:null,approval:null},id);
}
`;
export const taskJsonSource=String.raw`import { z } from 'zod';
import type { Adapters } from './contracts';
import { taskId } from './task-contract';
import { runProgress } from './task-progress';
import { createTaskState,readTaskState } from './task-snapshot';
const commandSchema=z.discriminatedUnion('action',[
 z.object({action:z.literal('task-start'),id:taskId,question:z.string().trim().min(1).max(1000)}).strict(),
 z.object({action:z.literal('task-validate'),json:z.string().max(14000)}).strict(),
]);
export async function runTaskCommand(input:unknown,adapters:Adapters,instructions:string){
 const command=commandSchema.parse(input);
 if(command.action==='task-validate'){let decoded:unknown;try{decoded=JSON.parse(command.json);}catch{throw new Error('task_json：检查点不是合法 JSON');}return {task:readTaskState(decoded),persisted:false};}
 if(!adapters.task)throw new Error('task_unavailable');
 const initial=await createTaskState(command.id,command.question,adapters.task),progress=await runProgress(command.question,adapters,instructions);
 const task=readTaskState({...initial,...progress});return {task,json:JSON.stringify(task),persisted:false};
}
`;
