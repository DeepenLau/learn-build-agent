'use client';

import { ModelModeControl } from './model-settings';

export function ProjectModelControls() {
  return <div className="project-model-controls"><ModelModeControl /><p className="text-sm text-muted-foreground">配置不会发起请求。运行当前工程会使用所选模式；课程行为检查始终模拟，不验证供应商质量。</p></div>;
}
