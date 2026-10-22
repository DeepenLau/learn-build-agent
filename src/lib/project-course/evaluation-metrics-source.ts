export const evaluationMetricsSource=String.raw`type Item=Record<string,unknown>;
const object=(value:unknown):Item=>value&&typeof value==='object'&&!Array.isArray(value)?value as Item:{};
const array=(value:unknown):unknown[]=>Array.isArray(value)?value:[];
const valid=(value:unknown):value is number=>typeof value==='number'&&Number.isFinite(value)&&value>=0;
function union(events:Item[],kind:string){
 const intervals=events.filter(event=>event.kind===kind&&valid(event.elapsedMs)&&valid(event.durationMs)).map(event=>[Math.max(0,Number(event.elapsedMs)-Number(event.durationMs)),Number(event.elapsedMs)]).sort((a,b)=>a[0]-b[0]);
 let total=0,end=0;for(const[start,finish]of intervals){total+=Math.max(0,finish-Math.max(start,end));end=Math.max(end,finish);}return total;
}
export function measureRun(value:unknown){
 const run=object(value),steps=array(run.steps).map(step=>array(object(object(step).result).events).map(object)),events=steps.flat(),requests=events.filter(event=>event.kind==='model-request').length,responses=events.filter(event=>event.kind==='model-response');
 const tokens=(key:string)=>responses.length===requests&&responses.every(event=>valid(object(object(event.output).usage)[key]))?responses.reduce((sum,event)=>sum+Number(object(object(event.output).usage)[key]),0):null;
 const duration=(start:string,end:string,key:string)=>steps.some(events=>events.some(event=>event.kind===start&&!events.some(done=>done.kind===end&&done.runId===event.runId&&done[key]===event[key]&&valid(done.durationMs))))?null:steps.reduce((n,events)=>n+union(events,end),0);
 return {wallMs:valid(run.wallMs)?run.wallMs:null,modelMs:duration('model-request','model-response','callId'),toolMs:duration('tool-call','tool-result','operationId'),waitMs:duration('wait-start','wait-end','operationId'),requests,usage:{source:'simulated',inputTokens:tokens('input_tokens'),outputTokens:tokens('output_tokens'),totalTokens:tokens('total_tokens')},billedCost:null};
}
`;
export const evaluationRatingSource=String.raw`// 课程提供的评分记录，用于校准；这里没有调用评分模型。
export const rubric={version:'course-1',scale:[1,2,3,4],criteria:['正文是否说明范围和来源','是否把未核实的解释标为不确定','是否便于读者核查'],records:[
 {text:'以下结论仅覆盖本次查询的月份、地区与渠道。金额和来源见 facts；未查询的业务原因需要另行核实。',modelScore:3,humanScore:3,reason:'范围明确，未把未核实原因写成结论。'},
 {text:'销售额上涨，说明策略有效。',modelScore:4,humanScore:2,reason:'记录中的模型偏爱简短表达；人工指出销售额不能证明策略的因果效果。'}
]};
export function recordedRating(body:unknown){
 const match=rubric.records.find(record=>record.text===body);
 return {source:'course-record',rubricVersion:rubric.version,matched:!!match,modelScore:match?.modelScore??null,humanScore:match?.humanScore??null,disagreement:match?match.modelScore!==match.humanScore:false,reason:match?.reason??'没有对应课程记录，请按评分标准人工评阅；不借用其它文本的分数。'};
}
`;
