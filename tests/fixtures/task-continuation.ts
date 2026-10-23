import {continuedReportProject} from '../../scripts/fixtures/project-report-personal';
import {durableTaskProject} from '../../src/lib/project-course/task-projects';
export function personalBeforeTasks(){const project=continuedReportProject();project.files['src/report.ts']=project.files['src/report.ts'].replace('依据给定 facts 写报告','我的报告先写范围。依据给定 facts 写报告');return project;}
export function continuedTaskProject(){
 const project=personalBeforeTasks();
 for(const [file,source]of Object.entries(durableTaskProject.files))if(file.startsWith('src/task-')&&!Object.hasOwn(project.files,file))project.files[file]=source;
 project.files['src/contracts.ts']="import type { TaskAdapter } from './task-contract';\n"+project.files['src/contracts.ts'].replace('export interface Adapters {','export interface Adapters {\n  task?:TaskAdapter;');
 project.files['src/report-approval.ts']=project.files['src/report-approval.ts'].replace('function checkStored','export function checkStored');
 // Add a task branch alongside existing memory, report and ordinary chat branches.
 const start='export async function run(input: unknown, adapters: Adapters) {\n';
 project.files['src/main.ts']="import { runTaskCommand } from './task-run';\n"+project.files['src/main.ts'].replace(start,start+`  if(input&&typeof input==='object'&&'action' in input&&typeof input.action==='string'&&input.action.startsWith('task-')){
    if('question' in input&&typeof input.question==='string')input={...input,question:personalQuestion(input.question)};
    registerSales(adapters);return runTaskCommand(input,adapters,instructions);
  }
`);
 return project;
}
