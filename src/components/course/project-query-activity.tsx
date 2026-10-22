import type {TraceEvent} from '@/lib/execution/types';
import {queryReadMetrics} from '@/lib/execution/query-activity';
export function ProjectQueryActivity({events}:{events:TraceEvent[]}){
 const metrics=queryReadMetrics(events);
 const activity=events.filter(event=>event.kind==='tool-reuse'||event.kind==='wait-end');
 if(!metrics.reads&&!activity.length)return null;
 return <section aria-label="查询与等待证据" className="project-query-activity">
  <h3>查询与等待证据</h3>
  <p>实际读取 {metrics.reads} 次 · 复用结果 {metrics.reused} 次 · 读取最大在途 {metrics.peak}</p>
  <p>根据宿主记录的操作开始、结束和成功结果凭据统计。等待可能重叠，下面的时长不能直接相加作为整次运行耗时。</p>
  <details><summary>查看复用来源与每次等待</summary><ol>{activity.map(event=><li key={event.id}>
   <p>{event.label}{event.callId?` · ${event.callId}`:''}{event.durationMs===undefined?'':` · ${event.durationMs} ms`}</p>
   <pre>{JSON.stringify(event.output,null,2)}</pre>
  </li>)}</ol></details>
 </section>;
}
