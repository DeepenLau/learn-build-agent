export const memoryContractSource = String.raw`import { z } from 'zod';
import { queryFactSchema,queryKey,factKey } from './sales-query-contract';
const noCredential=(value:string)=>!/(?:sk-[A-Za-z0-9_-]+|bearer\s+\S+|(?:api[_-]?key|password|token|secret|密码|密钥)\s*[:=：]\s*\S+)/i.test(value);
export const memoryIdSchema=z.string().regex(/^[A-Za-z0-9_-]{1,80}$/).refine(noCredential,'不保存凭据');
export const memorySourceSchema=z.object({kind:z.enum(['explicit-user','user-correction','tool-observation']),sessionId:memoryIdSchema,actionId:memoryIdSchema}).strict();
export const memoryKeySchema=z.enum(['report_length','report_format','answer_language']);
export const memoryValueSchema=z.enum(['brief','detailed','bullets','paragraphs','zh','en']);
export const memoryKeywordsSchema=z.array(z.string().trim().min(1).max(24).refine(noCredential,'不保存凭据')).min(1).max(8);
const values={report_length:['brief','detailed'],report_format:['bullets','paragraphs'],answer_language:['zh','en']};
export const memoryQuestionSchema=z.string().trim().min(1).max(1000).refine(noCredential,'不发送或保存凭据');
const entryFields={id:memoryIdSchema,keywords:memoryKeywordsSchema,
  supersedes:z.array(memoryIdSchema).max(32).default([]),supersededBy:memoryIdSchema.optional(),
  source:memorySourceSchema,createdAt:z.number().int().nonnegative(),expiresAt:z.number().int().nonnegative()};
const preferenceEntry=z.object({...entryFields,kind:z.literal('preference'),key:memoryKeySchema,value:memoryValueSchema}).strict().refine(entry=>values[entry.key].includes(entry.value),'偏好键值不匹配');
const observationEntry=z.object({...entryFields,kind:z.literal('observation'),key:z.string().min(1).max(300),value:queryFactSchema}).strict().refine(entry=>entry.key===queryKey(entry.value.filters)&&noCredential(JSON.stringify(entry.value)),'观察来源或范围无效');
export const memoryEntrySchema=z.union([preferenceEntry,observationEntry]);
export type MemoryEntry=z.infer<typeof memoryEntrySchema>;
export const memoryStateSchema=z.object({schema:z.literal(1),entries:z.array(memoryEntrySchema).max(32)}).strict().refine(state=>{
  const byId=new Map(state.entries.map(entry=>[entry.id,entry]));
  if(byId.size!==state.entries.length)return false;
  for(const entry of state.entries){
    if(new Set(entry.supersedes).size!==entry.supersedes.length||entry.supersedes.some(id=>id===entry.id||byId.get(id)?.supersededBy!==entry.id))return false;
    const seen=new Set<string>();let current:MemoryEntry|undefined=entry;
    while(current?.supersededBy){if(seen.has(current.id))return false;seen.add(current.id);const next=byId.get(current.supersededBy);if(!next?.supersedes.includes(current.id))return false;current=next;}
  }
  return true;
},'纠正关联或条目标识无效');
export function memoryMeaning(entry:MemoryEntry){return entry.kind==='observation'?factKey(entry.value):entry.value;}
export function memoryGroup(entry:MemoryEntry){return entry.kind+':'+entry.key;}
export interface PreferenceAdapter {
  context():Promise<{now:number;sessionId:string;projectId:string}>;
  load():Promise<{revision:number;state:unknown}>;
  save(revision:number,state:unknown):Promise<{revision:number;state:unknown}>;
}
`;
export const memorySource = String.raw`import { z } from 'zod';
import type { Adapters } from './contracts';
import { memoryEntrySchema,memoryStateSchema,memoryIdSchema,memoryKeySchema,memoryValueSchema,memoryKeywordsSchema,type PreferenceAdapter } from './memory-contract';
const candidateSchema=z.object({
  action:z.literal('remember'),id:memoryIdSchema,kind:z.literal('preference'),
  key:memoryKeySchema,value:memoryValueSchema,keywords:memoryKeywordsSchema,
  explicit:z.literal(true),reusable:z.literal(true),ttlMs:z.number().int().min(1000).max(30*86400000),
}).strict();
export async function readMemory(io:PreferenceAdapter) {
  const loaded=await io.load();
  const parsed=memoryStateSchema.safeParse(loaded.state===null?{schema:1,entries:[]}:loaded.state);
  if(!parsed.success)throw new Error('memory_invalid：已保存的条目格式错误，原记录未覆盖');
  return {revision:loaded.revision,state:parsed.data};
}
export async function runMemoryCommand(input:unknown,adapters:Adapters & {preference?:PreferenceAdapter}) {
  const io=adapters.preference;
  if(!io)throw new Error('memory_unavailable：当前宿主没有偏好存储');
  const listing=z.object({action:z.literal('list-memory')}).strict().safeParse(input);
  const candidate=listing.success?null:candidateSchema.safeParse(input);
  if(candidate && !candidate.success)throw new Error('memory_selection：只保存用户明确选择、值得复用且符合约定的偏好');
  const loaded=await readMemory(io);
  const parsed={data:loaded.state};
  if(listing.success)return {memory:{status:'loaded',entries:parsed.data.entries,revision:loaded.revision}};
  if(!candidate?.success)throw new Error('memory_command');
  const context=await io.context(),value=candidate.data;
  if(parsed.data.entries.some(entry=>entry.id===value.id))throw new Error('memory_conflict：条目标识已存在');
  const entry=memoryEntrySchema.parse({id:value.id,kind:value.kind,key:value.key,value:value.value,keywords:value.keywords,
    source:{kind:'explicit-user',sessionId:context.sessionId,actionId:value.id},createdAt:context.now,expiresAt:context.now+value.ttlMs});
  const next=memoryStateSchema.parse({...parsed.data,entries:[...parsed.data.entries,entry]});
  const saved=await io.save(loaded.revision,next);
  return {memory:{status:'stored',entry,revision:saved.revision}};
}
`;

export const memoryRecallSource=String.raw`import { z } from 'zod';
import type { Adapters } from './contracts';
import { memoryMeaning,memoryGroup,type MemoryEntry,type PreferenceAdapter } from './memory-contract';
import { readMemory } from './memory';
export interface MemoryRecall {
  status:'matched'|'no_match'|'expired'|'conflict'|'error';
  entries:MemoryEntry[];expiredIds:string[];conflicts:string[];error?:string;
}
const normalized=(text:string)=>text.normalize('NFKC').toLowerCase();
const priority=(entry:MemoryEntry)=>entry.source.kind==='user-correction'?3:entry.source.kind==='explicit-user'?2:1;
export async function recallMemory(input:unknown,adapters:Adapters & {preference?:PreferenceAdapter}):Promise<MemoryRecall> {
  const {query}=z.object({action:z.literal('recall-memory'),query:z.string().trim().min(1).max(1000)}).strict().parse(input);
  if(!adapters.preference)return {status:'error',entries:[],expiredIds:[],conflicts:[],error:'memory_unavailable'};
  try {
    const {state}=await readMemory(adapters.preference),{now}=await adapters.preference.context();
    const relevant=state.entries.filter(entry=>!entry.supersededBy).map(entry=>({entry,score:new Set(entry.keywords.map(normalized).filter(word=>normalized(query).includes(word))).size})).filter(item=>item.score>0);
    const expiredIds=relevant.filter(item=>item.entry.expiresAt<=now).map(item=>item.entry.id);
    const active=relevant.filter(item=>item.entry.expiresAt>now);
    const conflicts=[...new Set(active.filter(item=>active.some(other=>memoryGroup(other.entry)===memoryGroup(item.entry)&&memoryMeaning(other.entry)!==memoryMeaning(item.entry))).map(item=>memoryGroup(item.entry)))];
    const ranked=active.filter(item=>!conflicts.includes(memoryGroup(item.entry))).sort((a,b)=>b.score-a.score||priority(b.entry)-priority(a.entry)||b.entry.createdAt-a.entry.createdAt||(a.entry.id<b.entry.id?-1:a.entry.id>b.entry.id?1:0));
    const entries=ranked.map(item=>item.entry);
    return {status:conflicts.length?'conflict':entries.length?'matched':expiredIds.length?'expired':'no_match',entries,expiredIds,conflicts};
  } catch(error) {
    return {status:'error',entries:[],expiredIds:[],conflicts:[],error:error instanceof Error?error.message:'memory_storage_error'};
  }
}
`;

export const memoryCorrectionSource=String.raw`import { z } from 'zod';
import type { Adapters } from './contracts';
import { memoryEntrySchema,memoryStateSchema,memoryIdSchema,memoryKeySchema,memoryValueSchema,memoryKeywordsSchema,type PreferenceAdapter } from './memory-contract';
import { readMemory } from './memory';
const correctionSchema=z.object({action:z.literal('correct-memory'),id:memoryIdSchema,kind:z.literal('preference'),key:memoryKeySchema,value:memoryValueSchema,keywords:memoryKeywordsSchema,
  oldIds:z.array(memoryIdSchema).min(1).max(32),explicit:z.literal(true),reusable:z.literal(true),ttlMs:z.number().int().min(1000).max(30*86400000),
}).strict();
export async function correctMemory(input:unknown,adapters:Adapters & {preference?:PreferenceAdapter}) {
 const selected=correctionSchema.safeParse(input);
 if(!selected.success)throw new Error('memory_selection：纠正需要明确的新值与旧条目标识');
 const io=adapters.preference;if(!io)throw new Error('memory_unavailable');
 const value=selected.data,{state,revision}=await readMemory(io),context=await io.context();
 const originals=state.entries.filter(entry=>value.oldIds.includes(entry.id));
 const active=state.entries.filter(entry=>entry.kind==='preference'&&entry.key===value.key&&!entry.supersededBy&&entry.expiresAt>context.now);
 if(new Set(value.oldIds).size!==value.oldIds.length||originals.length!==value.oldIds.length||state.entries.some(entry=>entry.id===value.id)||originals.some(entry=>entry.kind!=='preference'||entry.key!==value.key||!!entry.supersededBy)||active.some(entry=>!value.oldIds.includes(entry.id)))throw new Error('memory_conflict：旧值已变化或仍有未确认的冲突，请重新读取');
 const entry=memoryEntrySchema.parse({id:value.id,kind:value.kind,key:value.key,value:value.value,keywords:value.keywords,supersedes:value.oldIds,
  source:{kind:'user-correction',sessionId:context.sessionId,actionId:value.id},createdAt:context.now,expiresAt:context.now+value.ttlMs});
 const next=memoryStateSchema.parse({...state,entries:[...state.entries.map(old=>value.oldIds.includes(old.id)?{...old,supersededBy:entry.id}:old),entry]});
 const saved=await io.save(revision,next);return {memory:{status:'corrected',entry,revision:saved.revision}};
}
`;

export const memoryObservationSource=String.raw`import { z } from 'zod';
import type { Adapters } from './contracts';
import { memoryEntrySchema,memoryStateSchema,memoryIdSchema,memoryKeywordsSchema,memoryQuestionSchema,type PreferenceAdapter } from './memory-contract';
import { readMemory } from './memory';
import { queryFactSchema,queryKey } from './sales-query-contract';
import { runAgent } from './agent';
const commandSchema=z.object({action:z.literal('remember-observation'),id:memoryIdSchema,question:memoryQuestionSchema,keywords:memoryKeywordsSchema,explicit:z.literal(true),reusable:z.literal(true),ttlMs:z.number().int().min(1000).max(30*86400000)}).strict();
export async function rememberObservation(input:unknown,adapters:Adapters & {preference?:PreferenceAdapter},instructions:string) {
 const selected=commandSchema.safeParse(input);if(!selected.success)throw new Error('memory_selection：只保留明确选择的查询观察，不保存整段提问');
 const io=adapters.preference;if(!io)throw new Error('memory_unavailable');
 const value=selected.data,{state,revision}=await readMemory(io);
 if(state.entries.some(entry=>entry.id===value.id))throw new Error('memory_conflict：观察标识已存在');
 const answer=await runAgent(value.question,adapters,instructions);
 if(!('facts' in answer)||answer.errors.length||answer.facts.length!==1)throw new Error('memory_no_evidence：需要一次成功的单范围查询');
 const fact=queryFactSchema.parse(answer.facts[0]);
 const context=await io.context();
 const entry=memoryEntrySchema.parse({id:value.id,kind:'observation',key:queryKey(fact.filters),value:fact,keywords:value.keywords,
  source:{kind:'tool-observation',sessionId:context.sessionId,actionId:value.id},createdAt:context.now,expiresAt:context.now+value.ttlMs});
 const saved=await io.save(revision,memoryStateSchema.parse({...state,entries:[...state.entries,entry]}));
 return {memory:{status:'stored',entry,revision:saved.revision}};
}
`;
