import type { ProjectSource } from '../execution/types';
import { contextProject } from './context-project';
import { memoryContractSource,memorySource,memoryRecallSource,memoryCorrectionSource,memoryObservationSource } from './preference-source';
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
export const correctedPreferenceProject:ProjectSource={...preferenceRecallProject,version:'preference-corrected-v1',files:{...preferenceRecallProject.files,
 'src/memory-correct.ts':memoryCorrectionSource,
 'src/main.ts':"import { correctMemory } from './memory-correct';\n"+preferenceRecallProject.files['src/main.ts'].replace("  if(typeof input!=='string')", "  if(input && typeof input==='object' && 'action' in input && input.action==='correct-memory')return correctMemory(input,adapters);\n  if(typeof input!=='string')"),
}};
