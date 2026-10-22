'use client';
import type { ProjectScenario } from '@/lib/execution/types';

export function ProjectLoopScenario({ value, onChange }: { value: ProjectScenario; onChange: (scenario: ProjectScenario) => void }) {
  return <label>模拟工程场景<select aria-label="模拟工程场景" value={value} onChange={event => onChange(event.target.value as ProjectScenario)}>
    <option value="normal">正常查询（同批返回）</option><option value="stream-start-failure">首片段前失败</option><option value="stream-interrupted">两片段后断流</option>
    <optgroup label="工具循环"><option value="loop-reversed">倒序返回同批调用</option><option value="loop-sequential">每次只提出一个查询</option><option value="loop-no-final">重复同一查询，始终没有终答</option><option value="loop-many-tools">同批提出五次查询</option><option value="loop-empty">只有空白与非文本项</option><option value="loop-duplicate-id">同批调用标识重复</option><option value="loop-reused-id">跨批复用旧调用标识</option><option value="loop-slow-final">工具返回后，终答超过时间预算</option></optgroup>
  </select></label>;
}
