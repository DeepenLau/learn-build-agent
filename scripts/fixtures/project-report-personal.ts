import { salesComparisonProject } from '../../src/lib/project-course/sales-query-projects';
import { reportStarter,approvalStarter,reportPreviewProject,approvalRequestProject,reviewedReportProject,approvedReportProject } from '../../src/lib/project-course/report-projects';
export function continuedReportProject() {
 const personal=structuredClone(salesComparisonProject);
 personal.files['src/main.ts']=personal.files['src/main.ts'].replace('  registerSales(adapters);',"  input=input.trim();\n  if(input.startsWith('私密'))throw new Error('personal_input_guard');\n  registerSales(adapters);");
 personal.files['src/prompt.ts']=personal.files['src/prompt.ts'].replace('你是业务助理。','保持我的简短表达。你是业务助理。');
 personal.files['src/sales-query.ts']+='\n// My query implementation remains in this module.\n';
 for(const [file,source]of Object.entries(reportStarter.files))if(!Object.hasOwn(personal.files,file))personal.files[file]=source;
 const verified=reportPreviewProject.files['src/report.ts'];
 personal.files['src/report.ts']=personal.files['src/report.ts'].replace(/export function parseReport[\s\S]*?(?=export async function generateReport)/,verified.slice(verified.indexOf('export function parseReport'),verified.indexOf('export async function generateReport')));
 personal.files['src/main.ts']=personal.files['src/main.ts'].replace("import { runAgent } from './agent';","import { generateReport } from './report';").replace('  return runAgent(input, adapters, instructions);','  const {report}=await generateReport(input, adapters, instructions);\n  return {report};');
 for(const [file,source]of Object.entries(approvalStarter.files))if(!Object.hasOwn(personal.files,file))personal.files[file]=source;
 personal.files['src/contracts.ts']="import type { ReportAdapter } from './report-contract';\n"+personal.files['src/contracts.ts'].replace('export interface Adapters {','export interface Adapters {\n  report?: ReportAdapter;');
 personal.files['src/main.ts']="import { runReportCommand } from './report-approval';\n"+personal.files['src/main.ts'].replace('run(input: string,','run(input: unknown,').replace('  input=input.trim();',"  if(typeof input!=='string'){registerSales(adapters);return runReportCommand(input,adapters,instructions);}\n  input=input.trim();");
 const request=approvalRequestProject.files['src/report-approval.ts'];
 personal.files['src/report-approval.ts']=personal.files['src/report-approval.ts'].replace("  if (command.action==='prepare') throw new Error('report_prepare_unimplemented');\n",request.slice(request.indexOf("  if (command.action==='prepare')"),request.indexOf('  if (!record)')));
 const reviewed=reviewedReportProject.files['src/report-approval.ts'];
 personal.files['src/report-approval.ts']=personal.files['src/report-approval.ts'].replace("  throw new Error('report_transition_unimplemented');\n}\n",reviewed.slice(reviewed.indexOf('  if (context.now>=record.state.subject.expiresAt)')));
 const complete=approvedReportProject.files['src/report-approval.ts'];
 personal.files['src/report-approval.ts']=personal.files['src/report-approval.ts'].replace("  if (command.action==='deliver') throw new Error('report_delivery_unimplemented');\n",complete.slice(complete.indexOf("  if (command.action==='deliver')"),complete.indexOf('  const target:')));
 personal.files['src/main.ts']=personal.files['src/main.ts'].replace("  input=input.trim();\n  if(input.startsWith('私密'))throw new Error('personal_input_guard');", '  input=personalQuestion(input);').replace("if(typeof input!=='string'){registerSales(adapters);return runReportCommand(input,adapters,instructions);}", "if(typeof input!=='string'){if(input && typeof input==='object' && 'question' in input && typeof input.question==='string')input={...input,question:personalQuestion(input.question)};registerSales(adapters);return runReportCommand(input,adapters,instructions);}")+"\nfunction personalQuestion(input:string){input=input.trim();if(input.startsWith('私密'))throw new Error('personal_input_guard');return input;}\n";
 personal.files['src/main.ts']=personal.files['src/main.ts'].replace('  input=personalQuestion(input);','  const question=personalQuestion(input);').replace('generateReport(input, adapters, instructions)','generateReport(question, adapters, instructions)');
 return personal;
}
