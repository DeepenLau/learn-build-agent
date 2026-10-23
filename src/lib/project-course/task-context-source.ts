// Task questions keep their original historical scope across independent runs.
export const taskContextSource=String.raw`import { z } from 'zod';
import type { Adapters } from './contracts';
import { readSession, type Session } from './context-memory';
import { mergeSummary } from './context-summary';
export const taskContextSchema=z.unknown().default(null).transform((value,ctx):Session|null=>{
 if(value===null)return null;
 try{
  if(!value||typeof value!=='object'||!('id' in value)||typeof value.id!=='string')throw new Error('invalid_context');
  const session=readSession(value,value.id);
  if(session.turns.length)throw new Error('task_context_requires_summary');
  return session;
 }catch{ctx.addIssue({code:z.ZodIssueCode.custom,message:'任务查询上下文必须是保留来源的历史摘要'});return z.NEVER;}
});
export type TaskContext=z.infer<typeof taskContextSchema>;
export async function captureTaskContext(adapters:Adapters):Promise<TaskContext>{
 if(!adapters.session)return null;
 const session=readSession(await adapters.session.load(),adapters.session.id);
 return taskContextSchema.parse({...session,turns:[],summary:mergeSummary(session.summary,session.turns)});
}
`;
