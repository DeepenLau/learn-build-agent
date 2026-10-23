import {withCircuitTasks} from './circuit-task-project';
import type {ProjectSource} from '../execution/types';
import {retryTaskProject} from './retry-projects';
import {mcpScopeProject} from './mcp-http-projects';
import {circuitContractSource,circuitSourcesSource,circuitReadSource,circuitLabSource,circuitFallbackSource} from './circuit-source';
const base=retryTaskProject;
const modules=Object.fromEntries(Object.entries(mcpScopeProject.files).filter(([file])=>file.startsWith('src/mcp-')));
const typedErrors=`import {circuitFailure} from './circuit-contract';\nexport const classifyToolError=circuitFailure;\n`;
const typed=(source:string)=>source.replace(/new Error\('(invalid_result|invalid_arguments|mcp_not_discovered)[^']*'\)/g,"Object.assign(new Error('$1'),{code:'$1'})");
export const circuitLabProject:ProjectSource={...base,version:'circuit-lab-v1',files:{...base.files,...modules,
 'src/circuit-fallback.ts':circuitFallbackSource,'src/circuit-contract.ts':circuitContractSource,'src/circuit-sources.ts':circuitSourcesSource,'src/circuit-read.ts':circuitReadSource,'src/circuit-lab.ts':circuitLabSource,
 'src/contracts.ts':"import type {AnalysisContext} from './analysis-contract';\n"+base.files['src/contracts.ts'].replace('export interface Adapters extends ResourceAdapter {','export interface Adapters extends ResourceAdapter {\n  mcp(request:unknown):Promise<unknown>;').replace('handler: (args: T) => unknown','handler: (args: T, context:AnalysisContext & {operationId:string}) => unknown'),
 'src/tools.ts':mcpScopeProject.files['src/tools.ts'].replace('queryExecutor?: (args: unknown) => Promise<unknown>','queryExecutor?: (args: unknown,callId:string) => Promise<unknown>').replace('async args => {','async (args,context) => {').replace('queryExecutor(querySchema.parse(args))','queryExecutor(querySchema.parse(args),context.callId??context.operationId)'),
 'src/mcp-errors.ts':typedErrors,'src/mcp-result.ts':typed(mcpScopeProject.files['src/mcp-result.ts']),'src/mcp-scope.ts':typed(mcpScopeProject.files['src/mcp-scope.ts']),'src/mcp-client.ts':typed(mcpScopeProject.files['src/mcp-client.ts']),
 'src/mcp-service.ts':"import {resolveSources} from './circuit-sources';\n"+mcpScopeProject.files['src/mcp-service.ts'].replace('context.hasData ? context.data : salesFixture','resolveSources(context.hasData,context.data).primary'),
 'src/main.ts':`import type {Adapters} from './contracts';
import {initialCircuit} from './circuit-contract';
import {registerFallback} from './circuit-fallback';
import {openCircuit} from './circuit-read';
import {resolveSources} from './circuit-sources';
import {registerSales} from './tools';
import {runCircuitLab} from './circuit-lab';
export async function run(input:string,adapters:Adapters){
 const source=resolveSources(adapters.hasData,adapters.data),view={...adapters,hasData:true,data:source.primary};
 const circuit=await openCircuit(view,initialCircuit(),async()=>{},registerFallback(view,source.primary,source.backup));
 try{registerSales(view,(args,callId)=>circuit.read(args,callId));return await runCircuitLab(input.replace(/^实验 /,''),view,circuit.state);}
 finally{await circuit.close();}
}
`,
}};

export const circuitProject=withCircuitTasks(circuitLabProject);

export const circuitPartialProject:ProjectSource={...circuitProject,version:'circuit-partial-v1'};
export const circuitFallbackProject:ProjectSource={...circuitProject,version:'circuit-fallback-v1',files:{...circuitProject.files,
 'src/task-progress.ts':circuitProject.files['src/task-progress.ts'].replace("missing.length?'partial-report':'report'","missing.length?'blocked':'report'"),
 'src/report.ts':circuitProject.files['src/report.ts'].replace('  return composeReport(question,result.facts,adapters,missingFor(result,circuit));',"  const missing=missingFor(result,circuit);if(missing.length)throw new Error('report_incomplete');return composeReport(question,result.facts,adapters,missing);"),
}};
export const circuitProbeProject:ProjectSource={...circuitFallbackProject,version:'circuit-probe-v1',files:{...circuitFallbackProject.files,'src/circuit-fallback.ts':circuitFallbackProject.files['src/circuit-fallback.ts'].replace('enabled:true','enabled:false')}};
const stopOpen="   if(state.phase==='open'){await observe('blocked',query,false,'circuit_open',callId);throw circuitError('circuit_open');}\n";
export const circuitOpenProject:ProjectSource={...circuitProbeProject,version:'circuit-open-v1',files:{...circuitProbeProject.files,'src/circuit-read.ts':circuitProbeProject.files['src/circuit-read.ts'].replace("   if(state.phase==='half-open')",stopOpen+"   if(state.phase==='half-open')").replace("const probing=state.phase==='open';",'const probing=false;')}};
export const circuitOpenStarter:ProjectSource={...circuitOpenProject,version:'circuit-open-start-v1',files:{...circuitOpenProject.files,'src/circuit-read.ts':circuitOpenProject.files['src/circuit-read.ts'].replace('state.consecutiveFailures++;','/* Exercise: count temporary failures before deciding whether to open. */')}};
export const circuitProbeStarter:ProjectSource={...circuitOpenProject,version:'circuit-probe-start-v1'};
const fallbackSource=circuitProject.files['src/circuit-fallback.ts'];
export const circuitFallbackStarter:ProjectSource={...circuitProbeProject,version:'circuit-fallback-start-v1',files:{...circuitProbeProject.files,'src/circuit-fallback.ts':fallbackSource.slice(0,fallbackSource.indexOf(' return async(query:Query)=>'))+" return async(_query:Query)=>{throw circuitError('fallback_unavailable');};\n}\n"}};
export const circuitPartialStarter:ProjectSource={...circuitFallbackProject,version:'circuit-partial-start-v1'};
export const circuitChallengeStarter:ProjectSource={...circuitPartialProject,version:'circuit-challenge-v1',files:{...circuitPartialProject.files,'src/circuit-fallback.ts':fallbackSource.replace('||factKey(parsed.data)!==factKey(known.data)','')}};
