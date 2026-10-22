import {continuedTaskProject} from './task-continuation';
import {retryTaskProject} from '../../src/lib/project-course/retry-projects';
import {analysisRepairProject} from '../../src/lib/project-course/analysis-repair-projects';
export const personalBeforeRetry=()=>continuedTaskProject();
export function continuedRetryProject(){
 const project=personalBeforeRetry();
 for(const [file,source] of Object.entries(retryTaskProject.files))if(!Object.hasOwn(project.files,file))project.files[file]=source;
 project.files['src/contracts.ts']="import type {ResourceAdapter} from './retry-contract';\n"+project.files['src/contracts.ts'].replace('export interface Adapters {','export interface Adapters extends ResourceAdapter {');
 project.files['src/task-contract.ts']="import {retryStateSchema} from './retry-contract';\n"+project.files['src/task-contract.ts'].replace('schema:z.literal(1),id:taskId','retry:retryStateSchema,schema:z.literal(1),id:taskId');
 project.files['src/task-snapshot.ts']="import {initialRetry} from './retry-contract';\n"+project.files['src/task-snapshot.ts'].replace('return readTaskState({schema:1,id,question,','return readTaskState({retry:initialRetry(),schema:1,id,question,');
 const reference=retryTaskProject.files['src/task-run.ts'];
 const part=(from:string,to:string)=>reference.slice(reference.indexOf(from),reference.indexOf(to,reference.indexOf(from)));
 let task=project.files['src/task-run.ts'];
 task="import {retrySession,handoff} from './retry-run';\n"+task;
 task=task.replace(' const requireModel=',part(' const save=',' const requireModel=')+' const requireModel=');
 const from="   requireModel();",end="  }else if(['approval'";
 task=task.slice(0,task.indexOf(from))+part(from,end)+task.slice(task.indexOf(end));
 task=task.replace('  state=taskSchema.parse({...state,updatedAt:context.now});',part("  if(state.position==='needs-review')",'  state=taskSchema.parse')+'  state=taskSchema.parse({...state,updatedAt:context.now});');
 project.files['src/task-run.ts']=task;
 // Two existing registration paths retain the personal question guard and normalization.
 project.files['src/main.ts']="import {registerAnalysis} from './analysis-repair-tool';\n"+project.files['src/main.ts'].replaceAll('registerSales(adapters);','registerSales(adapters);registerAnalysis(adapters);');
 project.files['src/agent.ts']=project.files['src/agent.ts'].replace("import { salesTools } from './tool-contract';", "import { repairTools as salesTools } from './analysis-repair-contract';").replace("import { dispatch } from './tools';","import { dispatch } from './analysis-repair-tool';");
 const instruction=analysisRepairProject.files['src/prompt.ts'].split('分析并生成JSON产物时')[1];
 project.files['src/prompt.ts']=project.files['src/prompt.ts'].replace("';\n",'分析并生成JSON产物时'+instruction);
 return project;
}
