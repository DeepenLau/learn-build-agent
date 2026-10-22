import { contextProject } from '../../src/lib/project-course/context-project';
import { correctedPreferenceProject } from '../../src/lib/project-course/preference-projects';

// A personal 13 project: keep its original session, budget, query and prompt wiring.
export const personalBeforeMemory = structuredClone(contextProject);
personalBeforeMemory.version = 'personal-context-before-memory';
personalBeforeMemory.files['src/prompt.ts'] += '\nexport const personalStyle = "先写已确认的范围，再写金额。";\n';
personalBeforeMemory.files['src/main.ts'] = personalBeforeMemory.files['src/main.ts']
 .replace("import { instructions }", "import { instructions, personalStyle }")
 .replace('  const session =', "  input = normalizeQuestion(input);\n  const session =")
 .replace("instructions +", "instructions + personalStyle +") + `\nfunction normalizeQuestion(value: string) { if (value.includes('内部密钥')) throw new Error('personal_guard'); return value.trim(); }\n`;

export const personalPreferenceProject = structuredClone(personalBeforeMemory);
personalPreferenceProject.version = 'personal-memory-complete';
// The guide's add-missing-files action never overwrites an existing file.
for (const [path, source] of Object.entries(correctedPreferenceProject.files)) {
 if (path.startsWith('src/memory') && !Object.hasOwn(personalPreferenceProject.files,path)) personalPreferenceProject.files[path] = source;
}
personalPreferenceProject.files['src/contracts.ts'] = "import type { PreferenceAdapter } from './memory-contract';\n" + personalPreferenceProject.files['src/contracts.ts'].replace('export interface Adapters {','export interface Adapters {\n  preference?: PreferenceAdapter;');
personalPreferenceProject.files['src/agent.ts'] = personalPreferenceProject.files['src/agent.ts'].replace("from './budget'", "from './memory-budget'");
personalPreferenceProject.files['src/main.ts'] = `import { runMemoryCommand } from './memory';
import { rememberObservation } from './memory-observation';
import { recallMemory } from './memory-recall';
import { correctMemory } from './memory-correct';
import { memoryItems, memoryInstructions } from './memory-context';
` + personalPreferenceProject.files['src/main.ts']
 .replace('run(input: string,','run(input: unknown,')
 .replace('  input = normalizeQuestion(input);', `  if (input && typeof input === 'object' && 'action' in input) {
    if (input.action === 'remember-observation') {
      if ('question' in input && typeof input.question === 'string') normalizeQuestion(input.question);
      registerSales(adapters); return rememberObservation(input, adapters, instructions + personalStyle);
    }
    if (input.action === 'recall-memory') return { memory: await recallMemory(input, adapters) };
    if (input.action === 'correct-memory') return correctMemory(input, adapters);
  }
  if (typeof input !== 'string') return runMemoryCommand(input, adapters);
  const question = normalizeQuestion(input);`)
 .replace('  const answer = await runAgent', `  const memory = await recallMemory({ action: 'recall-memory', query: question }, adapters);
  console.log('记忆召回', {status:memory.status,candidateIds:memory.entries.map(entry=>entry.id),...(memory.error?{error:memory.error}:{})});
  const answer = await runAgent`)
 .replace('runAgent(input, adapters', 'runAgent(question, adapters')
 .replace('instructions + personalStyle +', "instructions + personalStyle + memoryInstructions +")
 .replace('items: historyFor(session)', 'items: [...memoryItems(memory), ...historyFor(session)]');
