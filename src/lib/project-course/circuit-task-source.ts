export const circuitReportSource=String.raw`import {z} from 'zod';
import {unresolvedQueryErrors} from './query-outcome';
import {querySchema,type Fact} from './sales-query-contract';
import type {CircuitState} from './circuit-contract';
export const missingSchema=z.object({callId:z.string().min(1).max(160),code:z.string().regex(/^[a-z][a-z0-9_]{0,63}$/),filters:querySchema.nullable()}).strict();
export type Missing=z.infer<typeof missingSchema>;
export function missingFor(result:{facts:Fact[];errors:{callId:string;code:string}[]},circuit?:CircuitState,items:unknown[]=[]):Missing[]{
 const missing=unresolvedQueryErrors(result.errors,items).map(error=>missingSchema.parse({...error,filters:circuit?.observations.slice().reverse().find(item=>item.callId===error.callId&&!item.ok)?.query??null}));
 result.facts.forEach((fact,index)=>{if('kind'in fact&&fact.kind==='comparison'&&fact.status==='incomplete')missing.push({callId:'comparison_'+index,code:'comparison_incomplete',filters:null});});
 return missing;
}
`;
