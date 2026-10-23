export const evaluationAnalysisSource=String.raw`type Item=Record<string,unknown>;
const object=(value:unknown):Item=>value&&typeof value==='object'&&!Array.isArray(value)?value as Item:{};
const array=(value:unknown):unknown[]=>Array.isArray(value)?value:[];
const key=(event:Item)=>String(event.runId)+':'+String(event.operationId);
function canonical(value:unknown,name=''):unknown{
 if(Array.isArray(value))return name==='rowIds'&&value.every(item=>typeof item==='string')?[...value].sort():value.map(item=>canonical(item));
 if(value&&typeof value==='object')return Object.fromEntries(Object.entries(value).sort(([a],[b])=>a<b?-1:a>b?1:0).map(([name,item])=>[name,canonical(item,name)]));
 return value;
}
const equal=(a:unknown,b:unknown)=>JSON.stringify(canonical(a))===JSON.stringify(canonical(b));
const json=(value:unknown):Item=>{try{return object(JSON.parse(String(value)));}catch{return{};}};
export function analysisOperations(events:Item[],wanted:unknown,expectedRegressions:unknown):string[]{
 if(object(wanted).kind!=='regions')return[];
 const resultOf=(call:Item)=>events.find(event=>event.kind==='tool-result'&&event.runId===call.runId&&event.callId===call.callId&&event.operationId===call.operationId&&Number(event.sequence)>Number(call.sequence));
 const paired=(call:Item,returned:Item)=>events.some(event=>event.kind==='model-response'&&event.runId===call.runId&&Number(event.sequence)<Number(call.sequence)&&array(object(event.output).output).some(value=>{const proposed=object(value);return proposed.type==='function_call'&&proposed.name===call.label&&proposed.call_id===call.callId&&equal(json(proposed.arguments),call.input);}))&&events.some(event=>event.kind==='model-request'&&event.runId===call.runId&&Number(event.sequence)>Number(returned.sequence)&&array(object(event.input).input).some(value=>{const item=object(value);return item.type==='function_call_output'&&item.call_id===call.callId&&equal(json(item.output),returned.output);}));
 const execution=(call:Item,returned:Item)=>{
  const start=events.find(event=>event.kind==='analysis-start'&&event.runId===call.runId&&event.callId===call.callId&&Number(event.sequence)>Number(call.sequence));
  const end=start&&events.find(event=>event.kind==='analysis-result'&&event.runId===start.runId&&event.callId===start.callId&&event.operationId===start.operationId&&Number(event.sequence)>Number(start.sequence)&&Number(event.sequence)<Number(returned.sequence));
  if(!start||!end||!equal(start.output,object(end.output).snapshot))return null;
  return {snapshot:object(start.output),result:object(end.output)};
 };
 const accepted:string[]=[];
 for(const call of events.filter(event=>event.kind==='tool-call'&&['analyze_sales','repair_analysis'].includes(String(event.label)))){
  const returned=resultOf(call),receipt=object(returned?.output);
  if(!returned||receipt.ok!==true||!equal(receipt.fact,wanted)||!paired(call,returned))continue;
  const run=execution(call,returned);if(!run)continue;
  const {snapshot,result}=run,artifact=object(result.artifact),value=json(artifact.content),binding=object(receipt.artifact),args=object(call.input);
  if(result.status!=='completed'||snapshot.file!=='analysis.ts'||!equal(snapshot.filters,object(wanted).filters)||snapshot.dataset!==object(wanted).dataset||snapshot.rowCount!==object(wanted).rowCount||artifact.id!==snapshot.id||binding.id!==artifact.id||binding.sha256!==artifact.sha256||binding.name!==artifact.name||artifact.name!=='sales-analysis.json'||artifact.mediaType!=='application/json'||!/^[a-f0-9]{64}$/.test(String(artifact.sha256)))continue;
  if(snapshot.regressions!==undefined){
   if(!Array.isArray(expectedRegressions)||!equal(value.current,wanted)||!equal(value.regressions,expectedRegressions)||!equal(snapshot.regressions,expectedRegressions.map(value=>{const fact=object(value);return{dataset:fact.dataset,filters:fact.filters,rowCount:fact.rowCount};})))continue;
  }else if(!equal(value,wanted))continue;
  if(call.label==='analyze_sales'){
   if(args.code!==snapshot.code||!equal(args.filters,object(wanted).filters)||snapshot.repairOf!==undefined)continue;
  }else{
   const baseStart=events.find(event=>event.kind==='analysis-start'&&event.runId===call.runId&&object(event.output).id===args.analysisId&&Number(event.sequence)<Number(call.sequence));
   const original=baseStart&&events.find(event=>event.kind==='tool-call'&&event.label==='analyze_sales'&&event.runId===baseStart.runId&&event.callId===baseStart.callId&&Number(event.sequence)<Number(baseStart.sequence));
   const failed=original&&resultOf(original),base=object(baseStart?.output),patch=object(snapshot.repairOf),review=object(receipt.review),originalRun=original&&failed&&execution(original,failed);
   if(!original||!failed||!originalRun||object(failed.output).ok!==false||object(object(failed.output).repair).analysisId!==base.id||!paired(original,failed)||base.sourceDigest!==args.baseDigest||object(original.input).code!==base.code||!equal(object(original.input).filters,object(wanted).filters)||patch.id!==base.id||patch.baseDigest!==base.sourceDigest||base.dataDigest!==snapshot.dataDigest||!equal(base.regressions,snapshot.regressions)||review.before!==base.id||review.after!==snapshot.id||review.accepted!==true)continue;
   if(args.target!=='analysis.ts'||typeof args.find!=='string'||!args.find||args.find.length>200||typeof args.replace!=='string'||args.replace.length>200||/[\n\r\u2028\u2029]/.test(args.find+args.replace)||typeof base.code!=='string')continue;
   const offset=base.code.indexOf(args.find);
   if(offset<0||base.code.indexOf(args.find,offset+1)>=0||base.code.replace(args.find,args.replace)!==snapshot.code||base.code===snapshot.code)continue;
   accepted.push(key(original));
  }
  accepted.push(key(call));
 }
 return accepted;
}
`;
