import {continuedRetryProject} from './retry-continuation';
import {circuitProject} from '../../src/lib/project-course/circuit-projects';
import {withCircuitTasks} from '../../src/lib/project-course/circuit-task-project';
export const personalBeforeCircuit=()=>continuedRetryProject();
export function continuedCircuitProject(){
 const project=personalBeforeCircuit(),main=project.files['src/main.ts'];
 // The add-files control supplies only missing files; all existing modules below need explicit edits.
 for(const [file,source]of Object.entries(circuitProject.files))if(!Object.hasOwn(project.files,file))project.files[file]=source;
 project.files['src/contracts.ts']="import type {AnalysisContext} from './analysis-contract';\n"+project.files['src/contracts.ts'].replace('export interface Adapters extends ResourceAdapter {','export interface Adapters extends ResourceAdapter {\n mcp(request:unknown):Promise<unknown>;').replace('handler: (args: T) => unknown','handler: (args: T,context:AnalysisContext & {operationId:string}) => unknown');
 project.files['src/tools.ts']="import {classifyToolError} from './mcp-errors';\n"+project.files['src/tools.ts'].replace('registerSales(adapters: Adapters)', 'registerSales(adapters: Adapters,queryExecutor?:(args:unknown,callId:string)=>Promise<unknown>)').replace('queryTool.name, args =>','queryTool.name, async (args,context) =>').replace('queryFactSchema.parse(querySales(data, querySchema.parse(args)))','queryFactSchema.parse(queryExecutor?await queryExecutor(querySchema.parse(args),context.callId??context.operationId):querySales(data,querySchema.parse(args)))').replace("error instanceof Error && error.message === 'comparison_scope' ? 'comparison_scope' : 'data_unavailable'","classifyToolError(error)")+"\nexport {querySales,querySchema,queryTool,queryFactSchema,salesTools};\n";
 // Apply the provided task/report wiring to the personal modules, not a complete reference replacement.
 // This transforms only the documented contract, snapshot, progress, approval and retry sections.
 const continued=withCircuitTasks(project);
 let wired=main.replace(/^import .* from '.\/(?:analysis-repair-tool|task-run|report-approval|tools|report)';\n/gm,'');
 wired="import {runCircuitBusiness} from './circuit-main';\n"+wired;
 wired=wired.replace("registerSales(adapters);registerAnalysis(adapters);if(input&&typeof input==='object'&&'action' in input&&typeof input.action==='string'&&input.action.startsWith('task-'))return runTaskCommand(input,adapters,instructions);return runReportCommand(input,adapters,instructions);","return runCircuitBusiness(input,adapters,instructions);");
 wired=wired.replace('  registerSales(adapters);registerAnalysis(adapters);\n  const {report}=await generateReport(question, adapters, instructions);\n  return {report};','  return runCircuitBusiness(question,adapters,instructions);');
 continued.files['src/main.ts']=wired;
 return continued;
}
