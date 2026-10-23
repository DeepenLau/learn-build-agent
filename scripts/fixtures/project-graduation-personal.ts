import type { ProjectSource } from '../../src/lib/execution/types';
import { evaluationPersonalAfter } from './project-evaluation-personal';
import { graduationDataSource, graduationSamplesSource } from '../../src/lib/project-course/graduation-source';

export const graduationPersonalBefore: ProjectSource = structuredClone(evaluationPersonalAfter);
export function continueGraduationProject(before: ProjectSource = graduationPersonalBefore): ProjectSource {
  return { ...before, files: { ...before.files,
    'src/graduation-data.ts': graduationDataSource,
    'src/graduation-samples.ts': graduationSamplesSource,
    'src/sales-data.ts': "export { salesFixture } from './graduation-data';\n",
    'src/evaluation-samples.ts': "export { evaluationPlan } from './graduation-samples';\n",
  } };
}
export const graduationPersonalAfter = continueGraduationProject();
