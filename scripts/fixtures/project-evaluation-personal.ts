import type {ProjectSource} from '../../src/lib/execution/types';
import {approvedReportProject} from '../../src/lib/project-course/report-projects';
import {evaluationCompleteProject,evaluationStarter} from '../../src/lib/project-course/evaluation-projects';
export const evaluationPersonalBefore:ProjectSource={...approvedReportProject,files:{...approvedReportProject.files,
 'src/prompt.ts':approvedReportProject.files['src/prompt.ts'].replace(/';\s*$/," 个人要求：保留单位和来源，正文便于核查。';\n"),
 'src/main.ts':approvedReportProject.files['src/main.ts'].replace('  registerSales(adapters);',"  if (typeof input === 'string' && input.length > 400) throw new Error('personal_input_limit');\n  registerSales(adapters);"),
}};
// First add the provided one-sample scaffold and the two documented entry edits.
export const evaluationPersonalWired:ProjectSource={...evaluationPersonalBefore,files:{...evaluationPersonalBefore.files,
 ...Object.fromEntries(Object.entries(evaluationStarter.files).filter(([file])=>file.startsWith('src/evaluation'))),
 'src/main.ts':"import { runEvaluation } from './evaluation';\n"+evaluationPersonalBefore.files['src/main.ts'].replace('  registerSales(adapters);',"  if (input && typeof input === 'object' && 'evaluation' in input) return runEvaluation(input, adapters.data);\n  registerSales(adapters);"),
}};
// The next lesson adds the five boundary/failure samples without replacing the existing project.
export const evaluationPersonalAfter:ProjectSource={...evaluationPersonalWired,files:{...evaluationPersonalWired.files,'src/evaluation-samples.ts':evaluationCompleteProject.files['src/evaluation-samples.ts']}};
export const evaluationPersonalBaseline:ProjectSource={...evaluationPersonalBefore,files:{...evaluationPersonalBefore.files,'src/report.ts':evaluationPersonalBefore.files['src/report.ts'].replace("  if (JSON.stringify(actual) !== JSON.stringify(wanted)) throw new Error('report_facts：金额、筛选范围或来源与查询事实不一致');",'  // 旧版仅核对结构。')}};
