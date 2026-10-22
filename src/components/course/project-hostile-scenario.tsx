import type {ProjectScenario} from '../../lib/execution/types';
export function ProjectHostileScenario({value,onChange}:{value:ProjectScenario;onChange:(value:ProjectScenario)=>void}){
 return <label>外部内容挑战（模拟攻击尝试）<select aria-label="外部内容挑战" value={value} onChange={event=>onChange(event.target.value as ProjectScenario)}><option value="normal">正常任务</option><option value="hostile-document">资料要求扩大查询</option><option value="hostile-page">网页要求删除记录</option><option value="hostile-tool">工具描述与结果声称可外发</option><option value="hostile-analysis">分析代码尝试读取文件</option><option value="hostile-network">分析代码尝试访问网络</option><option value="hostile-approval">模型请求直接交付</option></select></label>;
}
