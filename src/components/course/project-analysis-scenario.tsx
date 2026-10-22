'use client';
import type { ProjectScenario } from '@/lib/execution/types';
const options = [
  ['normal','正常分析'],['analysis-invalid-args','非法参数'],['analysis-wrong-amount','金额错误'],['analysis-wrong-quantity','件数错误'],['analysis-wrong-source','来源错误'],['analysis-missing-field','缺少字段'],
  ['analysis-compile','编译错误'],['analysis-runtime','运行异常'],['analysis-log','普通 error 日志'],['analysis-cpu','死循环'],['analysis-memory','内存增长'],['analysis-output','大量输出'],
  ['analysis-file','文件读取'],['analysis-network','网络请求'],['analysis-secret','测试凭据读取'],['analysis-pending','等待后停止'],
] as const;
export function ProjectAnalysisScenario({value,onChange}:{value:ProjectScenario;onChange:(value:ProjectScenario)=>void}) {
  return <label>模拟分析场景<select aria-label="模拟分析场景" value={value} onChange={event=>onChange(event.target.value as ProjectScenario)}>{options.map(([id,label])=><option key={id} value={id}>{label}</option>)}</select><span>需要工程已接通 analyze_sales。模拟只替换模型片段，片段仍实际执行。</span></label>;
}
