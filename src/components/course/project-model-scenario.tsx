'use client';

import type { ProjectScenario } from '@/lib/execution/types';
export function ProjectModelScenario({ value, onChange }: { value: ProjectScenario; onChange: (value: ProjectScenario) => void }) {
  return <label className="project-scenario">模拟模型故障<select aria-label="模拟模型故障" value={value} onChange={event => onChange(event.target.value as ProjectScenario)}><option value="normal">正常响应</option><option value="model-authentication">认证失败</option><option value="model-permission">权限不足</option><option value="model-balance">余额不足</option><option value="model-rate-limit-wait">限流：等待短于余量</option><option value="model-rate-limit-exhausted">限流：等待等于余量</option><option value="model-rate-limit-long">限流：等待超过余量</option><option value="model-rate-limit-unknown">限流：未知等待</option><option value="model-timeout">请求超时</option><option value="model-network">网络断开</option><option value="model-response-format">返回格式错误</option></select></label>;
}
