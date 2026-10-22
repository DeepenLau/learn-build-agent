import {runProjectEvaluation as run,replayProjectEvaluation as replay,type EvaluationOptions,type ProjectEvaluation,type EvaluationInput} from './evaluation-engine';
import type {ProjectSource,SandboxRequest,ExecutionOptions} from '../execution/types';
export type * from './evaluation-engine';
const execute=async(request:SandboxRequest,options:ExecutionOptions={})=>{const{executeSandbox}=await import('../execution/sandbox');const{simulateProjectModel}=await import('../execution/project-simulation');return executeSandbox(request,{...options,simulatedModel:(model,context)=>simulateProjectModel(model,context,request.scenario)});};
export const runProjectEvaluation=(input:EvaluationInput,options:EvaluationOptions={})=>run(input,{...options,execute:options.execute??execute});
export const replayProjectEvaluation=(report:ProjectEvaluation,index:number,current:ProjectSource,options:EvaluationOptions={})=>replay(report,index,current,{...options,execute:options.execute??execute});
