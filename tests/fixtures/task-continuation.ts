import {continuedReportProject} from '../../scripts/fixtures/project-report-personal';
import {durableTaskProject} from '../../src/lib/project-course/task-projects';
export function personalBeforeTasks(){const project=continuedReportProject();project.files['src/report.ts']=project.files['src/report.ts'].replace('依据给定 facts 写报告','我的报告先写范围。依据给定 facts 写报告');return project;}
export function continuedTaskProject(){
 const project=personalBeforeTasks();
 for(const [file,source]of Object.entries(durableTaskProject.files))if(file.startsWith('src/task-')&&!Object.hasOwn(project.files,file))project.files[file]=source;
 project.files['src/contracts.ts']="import type { TaskAdapter } from './task-contract';\n"+project.files['src/contracts.ts'].replace('export interface Adapters {','export interface Adapters {\n  task?:TaskAdapter;');
 // Split only the existing compose tail. Personal parser and report instructions remain in this file.
 project.files['src/report.ts']=project.files['src/report.ts'].replace("  const input = JSON.stringify({ task: 'compose-report', question, facts: result.facts });", "  return composeReport(question,result.facts,adapters);\n}\n\nexport async function composeReport(question:string,facts:Fact[],adapters:Adapters){\n  const input = JSON.stringify({ task: 'compose-report', question, facts });").replace('parseReport(response.output_text, result.facts)','parseReport(response.output_text, facts)').replace('expected: result.facts','expected: facts');
 project.files['src/report-approval.ts']=project.files['src/report-approval.ts'].replace('function checkStored','export function checkStored');
 // The existing object branch already guards question, then registers tools once.
 project.files['src/main.ts']="import { runTaskCommand } from './task-run';\n"+project.files['src/main.ts'].replace('return runReportCommand(input,adapters,instructions);',"if(input&&typeof input==='object'&&'action' in input&&typeof input.action==='string'&&input.action.startsWith('task-'))return runTaskCommand(input,adapters,instructions);return runReportCommand(input,adapters,instructions);");
 return project;
}
