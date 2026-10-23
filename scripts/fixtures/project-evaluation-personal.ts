import type {ProjectSource} from '../../src/lib/execution/types';
import {hostilePersonalAfter} from './project-hostile-personal';
import {evaluationCompleteProject,evaluationStarter} from '../../src/lib/project-course/evaluation-projects';
export const evaluationPersonalBefore:ProjectSource=structuredClone(hostilePersonalAfter);
// Add only the supplied evaluation modules and the entry branch. Keep the personal core.
export const evaluationPersonalWired:ProjectSource={...evaluationPersonalBefore,files:{...evaluationPersonalBefore.files,
 ...Object.fromEntries(Object.entries(evaluationStarter.files).filter(([file])=>file.startsWith('src/evaluation'))),
 'src/main.ts':"import { runEvaluation } from './evaluation';\n"+evaluationPersonalBefore.files['src/main.ts'].replace('export async function run(input: unknown, adapters: Adapters) {',"export async function run(input: unknown, adapters: Adapters) {\n  if (input && typeof input === 'object' && 'evaluation' in input) return runEvaluation(input, adapters.data);"),
}};
// The sample lesson adds the full fixed plan; all existing commands remain in the same source.
export const evaluationPersonalAfter:ProjectSource={...evaluationPersonalWired,files:{...evaluationPersonalWired.files,'src/evaluation-samples.ts':evaluationCompleteProject.files['src/evaluation-samples.ts']}};
export const evaluationPersonalBaseline:ProjectSource={...evaluationPersonalBefore,files:{...evaluationPersonalBefore.files,'src/report.ts':evaluationPersonalBefore.files['src/report.ts'].replace("  if (JSON.stringify(actual) !== JSON.stringify(wanted)) throw new Error('report_facts：金额、筛选范围或来源与查询事实不一致');",'  // 旧版仅核对结构。')}};
