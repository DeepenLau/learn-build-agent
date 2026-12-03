import {withCircuitTasks} from './circuit-task-project';
import type {ProjectSource} from '../execution/types';
import {queryCancelProject} from './query-cache-projects';
import {circuitContractSource,circuitSourcesSource,circuitReadSource,circuitLabSource,circuitFallbackSource} from './circuit-source';
const base=queryCancelProject;
const typedErrors=`import {circuitFailure} from './circuit-contract';\nexport const classifyToolError=circuitFailure;\n`;
const typed=(source:string)=>source.replace(/new Error\('(invalid_result|invalid_arguments|mcp_not_discovered)[^']*'\)/g,"Object.assign(new Error('$1'),{code:'$1'})");
export const circuitLabProject:ProjectSource={...base,version:'circuit-lab-v2',files:{...base.files,
 'src/circuit-fallback.ts':circuitFallbackSource,'src/circuit-contract.ts':circuitContractSource,'src/circuit-sources.ts':circuitSourcesSource,'src/circuit-read.ts':circuitReadSource,'src/circuit-lab.ts':circuitLabSource,
 'src/mcp-errors.ts':typedErrors,'src/mcp-result.ts':typed(base.files['src/mcp-result.ts']),'src/mcp-scope.ts':typed(base.files['src/mcp-scope.ts']),'src/mcp-client.ts':typed(base.files['src/mcp-client.ts']),
 'src/mcp-service.ts':"import {resolveSources} from './circuit-sources';\n"+base.files['src/mcp-service.ts'].replace('context.hasData ? context.data : salesFixture','resolveSources(context.hasData,context.data).primary'),

}};

export const circuitProject=withCircuitTasks(circuitLabProject);

export const circuitPartialProject:ProjectSource={...circuitProject,version:'circuit-partial-v2'};
export const circuitFallbackProject:ProjectSource={...circuitProject,version:'circuit-fallback-v2',files:{...circuitProject.files,
 'src/task-progress.ts':circuitProject.files['src/task-progress.ts'].replace("missing.length?'partial-report':'report'","missing.length?'blocked':'report'"),
 'src/report.ts':circuitProject.files['src/report.ts'].replace('  return composeReport(question,result.facts,adapters,missingFor(result,circuit,completed));',"  const missing=missingFor(result,circuit,completed);if(missing.length)throw new Error('report_incomplete');return composeReport(question,result.facts,adapters,missing);"),
}};
export const circuitProbeProject:ProjectSource={...circuitFallbackProject,version:'circuit-probe-v2',files:{...circuitFallbackProject.files,'src/circuit-fallback.ts':circuitFallbackProject.files['src/circuit-fallback.ts'].replace('enabled:true','enabled:false')}};
const stopOpen="   if(state.phase==='open'){await observe('blocked',query,false,'circuit_open',callId);throw circuitError('circuit_open');}\n";
export const circuitOpenProject:ProjectSource={...circuitProbeProject,version:'circuit-open-v2',files:{...circuitProbeProject.files,'src/circuit-read.ts':circuitProbeProject.files['src/circuit-read.ts'].replace("   if(state.phase==='half-open')",stopOpen+"   if(state.phase==='half-open')").replace("const probing=state.phase==='open';",'const probing=false;')}};
export const circuitOpenStarter:ProjectSource={...circuitOpenProject,version:'circuit-open-start-v2',files:{...circuitOpenProject.files,'src/circuit-read.ts':circuitOpenProject.files['src/circuit-read.ts'].replace('state.consecutiveFailures++;','/* Exercise: count temporary failures before deciding whether to open. */')}};
export const circuitProbeStarter:ProjectSource={...circuitOpenProject,version:'circuit-probe-start-v2'};
const fallbackSource=circuitProject.files['src/circuit-fallback.ts'];
export const circuitFallbackStarter:ProjectSource={...circuitProbeProject,version:'circuit-fallback-start-v2',files:{...circuitProbeProject.files,'src/circuit-fallback.ts':fallbackSource.slice(0,fallbackSource.indexOf(' return async(query:Query)=>'))+" return async(_query:Query)=>{throw circuitError('fallback_unavailable');};\n}\n"}};
export const circuitFallbackInitialProject:ProjectSource={...circuitFallbackProject,version:'circuit-fallback-v2-initial',files:{...circuitFallbackProject.files,'src/circuit-fallback.ts':fallbackSource.replace('||factKey(parsed.data)!==factKey(known.data)','')}};
export const circuitPartialStarter:ProjectSource={...circuitFallbackProject,version:'circuit-partial-start-v2'};
export const circuitChallengeStarter:ProjectSource={...circuitPartialProject,version:'circuit-challenge-v2',files:{...circuitPartialProject.files,'src/circuit-fallback.ts':fallbackSource.replace('||factKey(parsed.data)!==factKey(known.data)','')}};
