export const queryOutcomeSource=String.raw`import { z } from 'zod';
import { factSchema } from './sales-query-contract';
import { analysisEvidenceFromTurn } from './analysis-history';
const answerSchema=z.object({facts:z.array(factSchema),errors:z.array(z.object({callId:z.string(),code:z.string()}).strict())}).passthrough();
type Answer=z.infer<typeof answerSchema>;
export function unresolvedQueryErrors(errors:Answer['errors'],items:unknown[]) {
 if(!errors.length)return errors;
 try{
  const history=analysisEvidenceFromTurn({id:'current-query',items});
  const repaired=new Set(history.evidence.flatMap(item=>item.analysis.kind==='repair'?[item.analysis.original.callId]:[]));
  return errors.filter(error=>!repaired.has(error.callId));
 }catch{return errors;}
}
export function querySucceeded(value:unknown,items:unknown[]):value is Answer {
 const parsed=answerSchema.safeParse(value);
 if(!parsed.success||!parsed.data.facts.length)return false;
 if(parsed.data.facts.some(fact=>'kind' in fact&&fact.kind==='comparison'&&fact.status==='incomplete'))return false;
 return unresolvedQueryErrors(parsed.data.errors,items).length===0;
}
`;
