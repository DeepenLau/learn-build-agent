import type {ProjectScenario} from '@/lib/execution/types';
export function ProjectQueryScenario({value,onChange}:{value:ProjectScenario;onChange:(scenario:ProjectScenario)=>void}){
 return <label>查询模拟场景<select aria-label="查询模拟场景" value={value} onChange={event=>onChange(event.target.value as ProjectScenario)}><option value="normal">正常模型请求</option><option value="query-duplicate-requests">同条件的三个查询</option></select></label>;
}
