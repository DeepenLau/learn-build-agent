import type { ProjectSource } from '../execution/types';
import { contextSummaryProject as contextProject } from './context-budget-projects';
import { memoryContractSource,memorySource,memoryRecallSource,memoryCorrectionSource,memoryObservationSource,memoryContextSource,memoryBudgetSource } from './preference-source';
export const preferenceWriteProject:ProjectSource={...contextProject,version:'preference-write-v1',files:{...contextProject.files,
 'src/memory-contract.ts':memoryContractSource,'src/memory.ts':memorySource,
 'src/contracts.ts':"import type { PreferenceAdapter } from './memory-contract';\n"+contextProject.files['src/contracts.ts'].replace('export interface Adapters {','export interface Adapters {\n  preference?:PreferenceAdapter;'),
 'src/main.ts':"import { runMemoryCommand } from './memory';\n"+contextProject.files['src/main.ts'].replace('run(input: string,','run(input: unknown,').replace("  const session =", "  if(typeof input!=='string')return runMemoryCommand(input,adapters);\n  const session ="),
}};
export const preferenceObservationProject:ProjectSource={...preferenceWriteProject,version:'preference-observation-v1',files:{...preferenceWriteProject.files,
 'src/memory-observation.ts':memoryObservationSource,
 'src/main.ts':"import { rememberObservation } from './memory-observation';\n"+preferenceWriteProject.files['src/main.ts'].replace("  if(typeof input!=='string')", "  if(input && typeof input==='object' && 'action' in input && input.action==='remember-observation'){registerSales(adapters);return rememberObservation(input,adapters,instructions + '\\n' + contextInstructions);}\n  if(typeof input!=='string')"),
}};
export const preferenceRecallProject:ProjectSource={...preferenceObservationProject,version:'preference-recall-v1',files:{...preferenceObservationProject.files,
 'src/memory-recall.ts':memoryRecallSource,
 'src/main.ts':"import { recallMemory } from './memory-recall';\n"+preferenceObservationProject.files['src/main.ts'].replace("  if(typeof input!=='string')", "  if(input && typeof input==='object' && 'action' in input && input.action==='recall-memory')return {memory:await recallMemory(input,adapters)};\n  if(typeof input!=='string')"),
}};
export const preferenceContextProject:ProjectSource={...preferenceRecallProject,version:'preference-context-v1',files:{...preferenceRecallProject.files,
 'src/memory-context.ts':memoryContextSource,'src/memory-budget.ts':memoryBudgetSource,
 'src/agent.ts':preferenceRecallProject.files['src/agent.ts'].replace("from './budget'","from './memory-budget'"),
 'src/main.ts':"import { memoryItems,memoryInstructions } from './memory-context';\n"+preferenceRecallProject.files['src/main.ts']
  .replace('  const answer = await runAgent', "  const memory=await recallMemory({action:'recall-memory',query:input},adapters);\n  console.log('记忆召回',{status:memory.status,candidateIds:memory.entries.map(entry=>entry.id),expiredIds:memory.expiredIds,conflicts:memory.conflicts,...(memory.error?{error:memory.error}:{})});\n  const answer = await runAgent")
  .replaceAll(String.raw`instructions + '\n' + contextInstructions`,String.raw`instructions + '\n' + contextInstructions + '\n' + memoryInstructions`)
  .replace('items: historyFor(session)','items: [...memoryItems(memory),...historyFor(session)]'),
}};

export const correctedPreferenceProject:ProjectSource={...preferenceContextProject,version:'preference-corrected-v1',files:{...preferenceContextProject.files,
 'src/memory-correct.ts':memoryCorrectionSource,
 'src/main.ts':"import { correctMemory } from './memory-correct';\n"+preferenceContextProject.files['src/main.ts'].replace("  if(typeof input!=='string')", "  if(input && typeof input==='object' && 'action' in input && input.action==='correct-memory')return correctMemory(input,adapters);\n  if(typeof input!=='string')"),
}};


export const preferenceWriteStarter:ProjectSource={...contextProject,version:'preference-write-start-v1',files:{...contextProject.files,
 'src/memory-contract.ts':memoryContractSource,
 'src/memory.ts':memorySource.replace('explicit:z.literal(true),reusable:z.literal(true)','explicit:z.boolean(),reusable:z.boolean()'),
}};
const functionStub=(source:string,name:string,message:string)=>source.slice(0,source.indexOf('export async function '+name))+`export async function ${name}(_input:unknown,_adapters:Adapters & {preference?:PreferenceAdapter},_instructions=''):Promise<never>{throw new Error('${message}');}\n`;
export const preferenceObservationStarter:ProjectSource={...preferenceWriteProject,version:'preference-observation-start-v1',files:{...preferenceWriteProject.files,
 'src/memory-observation.ts':functionStub(memoryObservationSource,'rememberObservation','memory_observation_unimplemented'),
}};
export const preferenceRecallStarter:ProjectSource={...preferenceObservationProject,version:'preference-recall-start-v1',files:{...preferenceObservationProject.files,
 'src/memory-recall.ts':memoryRecallSource.slice(0,memoryRecallSource.indexOf('export async function recallMemory'))+"export async function recallMemory(_input:unknown,_adapters:Adapters & {preference?:PreferenceAdapter}):Promise<MemoryRecall>{return {status:'no_match',entries:[],expiredIds:[],conflicts:[]};}\n",
}};
export const preferenceContextStarter:ProjectSource={...preferenceRecallProject,version:'preference-context-start-v1',files:{...preferenceRecallProject.files,
 'src/memory-context.ts':memoryContextSource,'src/memory-budget.ts':"export { buildRequest } from './budget';\n",
}};
export const preferenceCorrectionStarter:ProjectSource={...preferenceContextProject,version:'preference-correction-start-v1',files:{...preferenceContextProject.files,
 'src/memory-correct.ts':functionStub(memoryCorrectionSource,'correctMemory','memory_correction_unimplemented'),
}};
export const preferenceChallengeStarter:ProjectSource={...correctedPreferenceProject,version:'preference-challenge-start-v1',files:{...correctedPreferenceProject.files,
 'src/memory-recall.ts':memoryRecallSource.replace('state.entries.filter(entry=>!entry.supersededBy).map','state.entries.map'),
}};
export const preferenceWriteInitialProject:ProjectSource={...preferenceWriteProject,version:'preference-write-v1-initial',files:{...preferenceWriteProject.files,
 'src/memory.ts':memorySource.replace('explicit:z.literal(true),reusable:z.literal(true)','explicit:z.literal(true),reusable:z.boolean()'),
}};
export const preferenceContextInitialProject:ProjectSource={...preferenceContextProject,version:'preference-context-v1-initial',files:{...preferenceContextProject.files,
 'src/memory-budget.ts':memoryBudgetSource.replace('candidate.max_output_tokens===baseline.max_output_tokens&&',''),
}};
