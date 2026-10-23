import type {ProjectSource} from '../../src/lib/execution/types';
import {continuedCircuitProject} from '../../tests/fixtures/circuit-continuation';
import {withHostileBoundaries} from '../../src/lib/project-course/hostile-projects';

export function hostilePersonalBefore(){
 const project=continuedCircuitProject();
 project.files['src/report.ts']=project.files['src/report.ts'].replace('依据给定 facts 写报告','保持我要求的简短正文。依据给定 facts 写报告');
 return project;
}
export function continueHostileReport(before:ProjectSource=hostilePersonalBefore()){
 const project=withHostileBoundaries(structuredClone(before));
 project.files['src/main.ts']="import {materialItems} from './external-data';\n"+project.files['src/main.ts']
  .replace("action:z.literal('preview-report'),question:z.string()", "action:z.literal('preview-report'),question:z.string(),grant:grantSchema.optional()")
  .replace('const {report}=await generateReport(question,adapters,instructions);', 'const {report,evidence}=await generateReport(question,adapters,instructions,{grant:command.grant});')
  .replace('items: [...memoryItems(memory)', 'items: [...materialItems(adapters.owner?.materials??[]),...memoryItems(memory)');
 return {...project,version:before.version};
}
export const hostilePersonalAfter=continueHostileReport();
