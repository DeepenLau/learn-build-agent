import { evaluationCompleteProject } from './evaluation-projects';
import type { ProjectSource } from '../execution/types';
import { graduationDataSource, graduationSamplesSource } from './graduation-source';

export const graduationStarter: ProjectSource = { ...evaluationCompleteProject, version: 'graduation-provided-v1', files: { ...evaluationCompleteProject.files, 'src/graduation-data.ts': graduationDataSource, 'src/graduation-samples.ts': graduationSamplesSource } };
export const graduationDataProject: ProjectSource = { ...graduationStarter, version: 'graduation-data-v1', files: { ...graduationStarter.files, 'src/sales-data.ts': "export { salesFixture } from './graduation-data';\n" } };
export const graduationProject: ProjectSource = { ...graduationDataProject, version: 'graduation-complete-v1', files: { ...graduationDataProject.files, 'src/evaluation-samples.ts': "export { evaluationPlan } from './graduation-samples';\n" } };
export const graduationReplayStarter: ProjectSource = { ...graduationProject, version: 'graduation-replay-fault-v1', files: { ...graduationProject.files, 'src/report.ts': graduationProject.files['src/report.ts'].replace("  if (JSON.stringify(actual) !== JSON.stringify(wanted)) throw new Error('report_facts：金额、筛选范围或来源与查询事实不一致');", '  // Teaching fault: report structure alone does not verify the actual facts.') } };
