export const circuitReportSource=String.raw`import {z} from 'zod';
import {querySchema,type Fact} from './sales-query-contract';
import type {CircuitState} from './circuit-contract';
export const missingSchema=z.object({callId:z.string().min(1).max(160),code:z.string().regex(/^[a-z][a-z0-9_]{0,63}$/),filters:querySchema.nullable()}).strict();
export type Missing=z.infer<typeof missingSchema>;
export function missingFor(result:{facts:Fact[];errors:{callId:string;code:string}[]},circuit?:CircuitState):Missing[]{
 const missing=result.errors.map(error=>missingSchema.parse({...error,filters:circuit?.observations.slice().reverse().find(item=>item.callId===error.callId&&!item.ok)?.query??null}));
 result.facts.forEach((fact,index)=>{if('kind'in fact&&fact.kind==='comparison'&&fact.status==='incomplete')missing.push({callId:'comparison_'+index,code:'comparison_incomplete',filters:null});});
 return missing;
}
`;
export const circuitQueriesSource=String.raw`import type {Adapters} from './contracts';
import type {CircuitState} from './circuit-contract';
import {resolveSources} from './circuit-sources';
import {registerFallback,fallbackPolicy} from './circuit-fallback';
import {openCircuit} from './circuit-read';
import {registerSales} from './tools';
import {registerAnalysis} from './analysis-repair-tool';
import {repairTools} from './analysis-repair-contract';
import {queryTransport} from './mcp-mode';
export async function withCircuitQueries<T>(adapters:Adapters,state:CircuitState,run:(active:Adapters,tools:unknown[])=>Promise<T>):Promise<T>{
 const source=resolveSources(adapters.hasData,adapters.data),active={...adapters,hasData:true,data:source.primary};
 if(queryTransport==='local'){registerSales(active);registerAnalysis(active);return run(active,repairTools);}
 // Task runs already saved running. Their retry tool wrapper saves the whole task after each completed call.
 const circuit=await openCircuit(active,state,async()=>{},fallbackPolicy.enabled?registerFallback(active,source.primary,source.backup):undefined);
 try{registerSales(active,(query,callId)=>circuit.read(query,callId));registerAnalysis(active);return await run(active,[...repairTools.filter(tool=>tool.name!=='query_sales'),...circuit.tools]);}
 finally{await circuit.close();}
}
`;
export const circuitMainSource=String.raw`import type {Adapters} from './contracts';
import {initialCircuit} from './circuit-contract';
import {withCircuitQueries} from './circuit-queries';
import {runCircuitLab} from './circuit-lab';
import {runTaskCommand} from './task-run';
import {runReportCommand} from './report-approval';
import {generateReport} from './report';
export async function runCircuitBusiness(input:unknown,adapters:Adapters,instructions:string){
 if(input&&typeof input==='object'&&'action'in input&&typeof input.action==='string'&&input.action.startsWith('task-'))return runTaskCommand(input,adapters,instructions);
 if(typeof input==='string'){
  const circuit=initialCircuit();
  return withCircuitQueries(adapters,circuit,async(active,tools)=>{
   if(input.startsWith('实验 '))return runCircuitLab(input.slice(3),active,circuit);
   const {report}=await generateReport(input,active,instructions,circuit,tools);return {report};
  });
 }
 if(input&&typeof input==='object'&&'action'in input&&input.action==='prepare'){const circuit=initialCircuit();return withCircuitQueries(adapters,circuit,(active,tools)=>runReportCommand(input,active,instructions,{tools,circuit}));}
 return runReportCommand(input,adapters,instructions);
}
`;
