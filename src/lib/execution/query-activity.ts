import type {TraceEvent} from './types';
export function queryReadMetrics(events:TraceEvent[]=[]){
 const started=new Set<string>(),active=new Set<string>();let peak=0;
 for(const event of events){if(event.kind==='tool-call'&&event.label==='query_sales_read'){started.add(event.operationId!);active.add(event.operationId!);peak=Math.max(peak,active.size);}else if(started.has(event.operationId!)&&(event.kind==='tool-result'||event.kind==='error'))active.delete(event.operationId!);}
 return {reads:started.size,peak,active:active.size,reused:events.filter(event=>event.kind==='tool-reuse').length};
}
