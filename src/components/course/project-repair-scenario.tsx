'use client';
import type { ProjectScenario } from '@/lib/execution/types';
const options=[['normal','件数错误 → 最小修复'],['repair-compile','编译错误 → 修复'],['repair-runtime','运行异常 → 修复'],['repair-current-only','只修当前数据，破坏回归'],['repair-repeat-error','改了代码，仍是原错误'],['repair-claim','只说已修好，没有补丁'],['repair-stale','旧源码摘要'],['repair-outside','修改工程文件'],['repair-budget','扩大预算'],['repair-data','替换数据'],['repair-permission','扩大权限'],['repair-command','系统命令字段'],['repair-unchanged','没有变化'],['repair-ambiguous','目标不唯一'],['repair-unrelated','夹带其它行'],['repair-capability','修复读取凭据'],['repair-resource','修复死循环（可主动停止）']] as const;
export function ProjectRepairScenario({value,onChange}:{value:ProjectScenario;onChange:(scenario:ProjectScenario)=>void}){
 return <label>模拟修复场景<select aria-label="模拟修复场景" value={value} onChange={event=>onChange(event.target.value as ProjectScenario)}>{options.map(([id,label])=><option key={id} value={id}>{label}</option>)}</select><span>需要工程已接通 repair_analysis。模拟提供错误和补丁，重跑与核对真实执行。</span></label>;
}
