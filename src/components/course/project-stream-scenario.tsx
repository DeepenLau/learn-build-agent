'use client';

import type { ProjectScenario } from '@/lib/execution/types';

export function ProjectStreamScenario({ value, onChange }: { value: ProjectScenario; onChange: (value: ProjectScenario) => void }) {
  return <label className="project-scenario">模拟场景<select aria-label="模拟流式场景" value={value} onChange={event => onChange(event.target.value as ProjectScenario)}><option value="normal">正常结束</option><option value="stream-start-failure">首片段前失败</option><option value="stream-interrupted">两片段后断流</option></select></label>;
}
